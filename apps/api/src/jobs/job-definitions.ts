import { z } from 'zod';

export const SYSTEM_HEARTBEAT_JOB = 'system.heartbeat' as const;

export interface JobDefinition<S extends z.ZodTypeAny = z.ZodTypeAny> {
  readonly name: string;
  readonly schema: S;
  readonly retryLimit: number;
  readonly retryDelay: number;
  readonly retryBackoff: boolean;
  readonly expireInSeconds: number;
}

export const DEFAULT_JOB_RETRY_POLICY = {
  retryLimit: 3,
  retryDelay: 30,
  retryBackoff: true,
  expireInSeconds: 300,
} as const;

export const JOB_DEFINITIONS = {
  [SYSTEM_HEARTBEAT_JOB]: {
    name: SYSTEM_HEARTBEAT_JOB,
    schema: z.object({
      source: z.string().optional(),
      triggeredAt: z.string().optional(),
    }),
    ...DEFAULT_JOB_RETRY_POLICY,
  },
} as const satisfies Record<string, JobDefinition>;

export type JobRegistry = typeof JOB_DEFINITIONS;
export type JobName = keyof JobRegistry;
export type JobPayload<K extends JobName> = z.infer<JobRegistry[K]['schema']>;

export const REGISTERED_JOB_NAMES = Object.keys(JOB_DEFINITIONS) as JobName[];
