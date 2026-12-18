import { randomUUID } from 'node:crypto';
import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import PgBoss from 'pg-boss';
import { AppConfigService } from '../config/app-config.service';
import { PinoLoggerService } from '../logging/pino-logger.service';
import { runWithRequestContext } from '../logging/request-context';
import {
  JOB_DEFINITIONS,
  REGISTERED_JOB_NAMES,
  SYSTEM_HEARTBEAT_JOB,
  type JobName,
  type JobPayload,
} from './job-definitions';

export interface WorkerStartOptions {
  pollingIntervalSeconds?: number;
  scheduleHeartbeat?: boolean;
  onHeartbeat?: (payload: JobPayload<typeof SYSTEM_HEARTBEAT_JOB>) => void | Promise<void>;
}

export interface TransactionalJobOptions {
  singletonKey?: string;
  retryLimit?: number;
  retryDelay?: number;
  retryBackoff?: boolean;
}

@Injectable()
export class JobsService implements OnModuleDestroy {
  private boss: PgBoss | null = null;
  private mode: 'none' | 'client' | 'worker' = 'none';
  private startPromise: Promise<PgBoss> | null = null;

  constructor(
    private readonly config: AppConfigService,
    private readonly logger: PinoLoggerService,
  ) {}

  async startClient(): Promise<PgBoss> {
    if (this.boss && (this.mode === 'client' || this.mode === 'worker')) {
      return this.boss;
    }
    if (this.startPromise) {
      return this.startPromise;
    }

    this.startPromise = this.initializeBoss({
      isWorker: false,
      pollingIntervalSeconds: 2,
    });
    return this.startPromise;
  }

  async startWorker(options?: WorkerStartOptions): Promise<PgBoss> {
    if (this.boss && this.mode === 'worker') {
      return this.boss;
    }

    if (this.boss && this.mode === 'client') {
      await this.stop();
    }

    const pollingIntervalSeconds = options?.pollingIntervalSeconds ?? 1;
    const boss = await this.initializeBoss({
      isWorker: true,
      pollingIntervalSeconds,
    });

    await this.registerHandler(
      SYSTEM_HEARTBEAT_JOB,
      async (jobs) => {
        for (const job of jobs) {
          const parsed = JOB_DEFINITIONS[SYSTEM_HEARTBEAT_JOB].schema.parse(job.data ?? {});
          await runWithRequestContext({ requestId: `job-${job.id}` }, async () => {
            this.logger.log(
              {
                event: 'system.heartbeat',
                jobId: job.id,
                source: parsed.source ?? 'cron',
                timestamp: new Date().toISOString(),
              },
              'JobsWorker',
            );
            if (options?.onHeartbeat) {
              await options.onHeartbeat(parsed);
            }
          });
        }
      },
      { pollingIntervalSeconds },
    );

    if (options?.scheduleHeartbeat !== false) {
      await boss.schedule(
        SYSTEM_HEARTBEAT_JOB,
        '* * * * *',
        { source: 'cron' },
        { tz: 'Asia/Kolkata' },
      );
      this.logger.log(
        { event: 'jobs.schedule.registered', jobName: SYSTEM_HEARTBEAT_JOB, cron: '* * * * *' },
        'JobsWorker',
      );
    }

    return boss;
  }

  async registerHandler<K extends JobName>(
    name: K,
    handler: (jobs: PgBoss.Job<JobPayload<K>>[]) => Promise<void>,
    options?: PgBoss.WorkOptions,
  ): Promise<string> {
    const boss = this.boss ?? (await this.startWorker());
    return boss.work<JobPayload<K>>(name, options ?? {}, async (jobs) => {
      await handler(jobs);
    });
  }

  async send<K extends JobName>(
    name: K,
    data: JobPayload<K>,
    options?: PgBoss.SendOptions,
  ): Promise<string | null> {
    const boss = await this.startClient();
    const def = JOB_DEFINITIONS[name];
    const validated = def.schema.parse(data) as object;
    return boss.send(name, validated, {
      retryLimit: def.retryLimit,
      retryDelay: def.retryDelay,
      retryBackoff: def.retryBackoff,
      expireInSeconds: def.expireInSeconds,
      ...options,
    });
  }

  /**
   * Schedules a delayed job inside an existing Prisma database transaction.
   * Uses pg-boss's native `SendOptions.db` adapter backed by `tx.$queryRawUnsafe`
   * so the job row commits or rolls back atomically with the business state change.
   */
  async scheduleDelayedInTransaction<K extends JobName>(
    tx: Prisma.TransactionClient,
    name: K,
    data: JobPayload<K>,
    delaySeconds: number,
    options?: TransactionalJobOptions,
  ): Promise<string | null> {
    if (!Number.isFinite(delaySeconds) || delaySeconds < 0) {
      throw new RangeError(
        `delaySeconds must be a non-negative finite number (got ${delaySeconds})`,
      );
    }

    const boss = await this.startClient();
    const def = JOB_DEFINITIONS[name];
    const validated = def.schema.parse(data) as object;

    const txDb: PgBoss.Db = {
      executeSql: async (text: string, values: unknown[]) => {
        const rows = await tx.$queryRawUnsafe<unknown[]>(text, ...values);
        return { rows };
      },
    };

    const startAfter = new Date(Date.now() + Math.round(delaySeconds * 1000));

    return boss.send(name, validated, {
      db: txDb,
      startAfter,
      retryLimit: options?.retryLimit ?? def.retryLimit,
      retryDelay: options?.retryDelay ?? def.retryDelay,
      retryBackoff: options?.retryBackoff ?? def.retryBackoff,
      expireInSeconds: def.expireInSeconds,
      ...(options?.singletonKey ? { singletonKey: options.singletonKey } : {}),
    });
  }

  async stop(): Promise<void> {
    if (!this.boss) {
      return;
    }
    const instance = this.boss;
    this.boss = null;
    this.mode = 'none';
    this.startPromise = null;
    await instance.stop({ graceful: true, timeout: 10000 });
    this.logger.log({ event: 'jobs.stopped' }, 'JobsService');
  }

  async onModuleDestroy(): Promise<void> {
    await this.stop();
  }

  private async initializeBoss(params: {
    isWorker: boolean;
    pollingIntervalSeconds: number;
  }): Promise<PgBoss> {
    const boss = new PgBoss({
      connectionString: this.config.databaseUrl,
      schema: this.config.pgBossSchema,
      schedule: params.isWorker,
      supervise: params.isWorker,
      pollingIntervalSeconds: params.pollingIntervalSeconds,
    });

    boss.on('error', (error: Error) => {
      const traceId = randomUUID();
      this.logger.error(
        {
          event: 'jobs.error',
          traceId,
          errorName: error.name,
          errorMessage: error.message,
        },
        undefined,
        'JobsService',
      );
    });

    await boss.start();

    for (const jobName of REGISTERED_JOB_NAMES) {
      const def = JOB_DEFINITIONS[jobName];
      await boss.createQueue(jobName, {
        name: jobName,
        retryLimit: def.retryLimit,
        retryDelay: def.retryDelay,
        retryBackoff: def.retryBackoff,
        expireInSeconds: def.expireInSeconds,
      });
    }

    this.boss = boss;
    this.mode = params.isWorker ? 'worker' : 'client';
    this.startPromise = null;

    this.logger.log(
      {
        event: 'jobs.started',
        mode: this.mode,
        schema: this.config.pgBossSchema,
      },
      'JobsService',
    );

    return boss;
  }
}
