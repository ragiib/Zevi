import { randomUUID } from 'node:crypto';
import { INestApplication } from '@nestjs/common';
import { SETTING_KEYS, SettingScopeType, type SettingKey } from '@zevi/shared';
import request from 'supertest';
import { seedDefaultSettings } from '../prisma/seed';
import { AuditService } from '../src/audit/audit.service';
import { createConfiguredApp } from '../src/bootstrap';
import { SYSTEM_HEARTBEAT_JOB } from '../src/jobs/job-definitions';
import { JobsService } from '../src/jobs/jobs.service';
import { PrismaService } from '../src/prisma/prisma.service';
import { SettingsService } from '../src/settings/settings.service';

describe('Foundation Integration (PostgreSQL + PostGIS)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let settingsService: SettingsService;
  let auditService: AuditService;
  let jobsService: JobsService;

  beforeAll(async () => {
    app = await createConfiguredApp();
    await app.init();

    prisma = app.get(PrismaService);
    settingsService = app.get(SettingsService);
    auditService = app.get(AuditService);
    jobsService = app.get(JobsService);
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(async () => {
    // Clean settings table (settings_history and audit_logs are append-only so we never delete from them)
    await prisma.$executeRaw`DELETE FROM "settings"`;
    settingsService.invalidateCache();
  });

  it('health endpoints verify liveness, DB connectivity, PostGIS extension, and 503 on DB outage', async () => {
    const liveRes = await request(app.getHttpServer()).get('/v1/health/live').expect(200);
    expect(liveRes.body.status).toBe('ok');

    const readyRes = await request(app.getHttpServer()).get('/v1/health/ready').expect(200);
    expect(readyRes.body.status).toBe('ok');
    expect(readyRes.body.database).toBe('up');
    expect(typeof readyRes.body.postgis).toBe('string');
    expect(readyRes.body.postgis.length).toBeGreaterThan(0);

    // Simulate database failure on readiness check and restore
    const spy = jest.spyOn(prisma, '$queryRaw').mockRejectedValueOnce(new Error('ECONNREFUSED'));
    const failRes = await request(app.getHttpServer()).get('/v1/health/ready').expect(503);
    expect(failRes.body.code).toBe('SERVICE_UNAVAILABLE');
    spy.mockRestore();
  });

  it('seedDefaultSettings is idempotent and never overwrites existing settings', async () => {
    const first = await seedDefaultSettings(prisma);
    expect(first.inserted).toBe(SETTING_KEYS.length);
    expect(first.skipped).toBe(0);

    // Customize one setting before running seed again
    await settingsService.set('service_radius_km', 7.5, null, 'Test custom value');

    const second = await seedDefaultSettings(prisma);
    expect(second.inserted).toBe(0);
    expect(second.skipped).toBe(SETTING_KEYS.length);

    settingsService.invalidateCache();
    const radius = await settingsService.get('service_radius_km');
    expect(radius).toBe(7.5);
  });

  it('enforces uniqueness on (key, scope_type, scope_id) even when scope_id is NULL', async () => {
    await prisma.$executeRaw`
      INSERT INTO "settings" ("key", "scope_type", "scope_id", "value", "version")
      VALUES ('service_radius_km', 'GLOBAL', NULL, '5'::jsonb, 1)
    `;

    await expect(
      prisma.$executeRaw`
        INSERT INTO "settings" ("key", "scope_type", "scope_id", "value", "version")
        VALUES ('service_radius_km', 'GLOBAL', NULL, '6'::jsonb, 1)
      `,
    ).rejects.toThrow();
  });

  it('SettingsService validates, writes settings + history + audit atomically, and updates cache', async () => {
    const actorId = randomUUID();
    const reqId = `req-${randomUUID()}`;

    await expect(
      settingsService.set('service_radius_km', -5, actorId, 'Invalid negative radius'),
    ).rejects.toThrow();

    await expect(
      settingsService.set('non_existent_key' as SettingKey, 123, actorId, 'Unknown key'),
    ).rejects.toThrow();

    // Populate cache with default first
    const initial = await settingsService.get('service_radius_km');
    expect(initial).toBe(5.0);

    const firstWrite = await settingsService.set('service_radius_km', 6.5, actorId, 'Pilot test', {
      requestId: reqId,
      ip: '127.0.0.1',
    });
    expect(firstWrite.version).toBe(1);

    // Same-process cache must immediately reflect the updated value
    expect(await settingsService.get('service_radius_km')).toBe(6.5);

    const secondWrite = await settingsService.set(
      'service_radius_km',
      7.0,
      actorId,
      'Second adjustment',
      { requestId: reqId },
    );
    expect(secondWrite.version).toBe(2);
    expect(await settingsService.get('service_radius_km')).toBe(7.0);

    const historyRows = await prisma.settingsHistory.findMany({
      where: { settingKey: 'service_radius_km', scopeType: SettingScopeType.GLOBAL },
      orderBy: { version: 'asc' },
    });
    expect(historyRows.length).toBeGreaterThanOrEqual(2);
    const lastHistory = historyRows[historyRows.length - 1];
    expect(lastHistory?.oldValue).toBe(6.5);
    expect(lastHistory?.newValue).toBe(7);
    expect(lastHistory?.version).toBe(2);
    expect(lastHistory?.changedBy).toBe(actorId);

    const auditRows = await prisma.auditLog.findMany({
      where: { requestId: reqId, entity: 'settings' },
      orderBy: { at: 'asc' },
    });
    expect(auditRows).toHaveLength(2);
    expect(auditRows[1]?.action).toBe('SETTING_UPDATED');
    expect(auditRows[1]?.actorId).toBe(actorId);

    // Scoped fallback: SHOP scope -> GLOBAL -> registry default
    const shopId = randomUUID();
    expect(
      await settingsService.get('service_radius_km', {
        scopeType: SettingScopeType.SHOP,
        scopeId: shopId,
      }),
    ).toBe(7.0);

    await settingsService.set('service_radius_km', 3.5, actorId, 'Shop specific override', {
      scopeType: SettingScopeType.SHOP,
      scopeId: shopId,
    });
    expect(
      await settingsService.get('service_radius_km', {
        scopeType: SettingScopeType.SHOP,
        scopeId: shopId,
      }),
    ).toBe(3.5);
    expect(await settingsService.get('service_radius_km')).toBe(7.0);
  });

  it('enforces append-only triggers on audit_logs and settings_history (UPDATE and DELETE fail)', async () => {
    const actorId = randomUUID();
    await settingsService.set('max_qty_per_item', 12, actorId, 'Trigger test');

    const auditRecord = await auditService.write({
      actor: actorId,
      action: 'TRIGGER_TEST',
      entity: 'test_entity',
      entityId: '123',
      after: {
        password: 'should-be-redacted',
        token: 'should-be-redacted',
        reasonCode: 'OUT_OF_STOCK',
      },
    });

    const storedAudit = await prisma.auditLog.findUniqueOrThrow({
      where: { id: auditRecord.id },
    });
    expect(storedAudit.after).toEqual({
      password: '[REDACTED]',
      token: '[REDACTED]',
      reasonCode: 'OUT_OF_STOCK',
    });

    await expect(
      prisma.$executeRaw`UPDATE "audit_logs" SET "action" = 'TAMPERED' WHERE "id" = ${auditRecord.id}::uuid`,
    ).rejects.toThrow(/append-only/i);

    await expect(
      prisma.$executeRaw`DELETE FROM "audit_logs" WHERE "id" = ${auditRecord.id}::uuid`,
    ).rejects.toThrow(/append-only/i);

    const historyRow = await prisma.settingsHistory.findFirstOrThrow({
      where: { settingKey: 'max_qty_per_item' },
      orderBy: { changedAt: 'desc' },
    });

    await expect(
      prisma.$executeRaw`UPDATE "settings_history" SET "reason" = 'TAMPERED' WHERE "id" = ${historyRow.id}::uuid`,
    ).rejects.toThrow(/append-only/i);

    await expect(
      prisma.$executeRaw`DELETE FROM "settings_history" WHERE "id" = ${historyRow.id}::uuid`,
    ).rejects.toThrow(/append-only/i);
  });

  it('runs system.heartbeat at least twice in worker mode and supports transactional delayed jobs', async () => {
    let heartbeatExecutions = 0;
    await jobsService.startWorker({
      pollingIntervalSeconds: 0.2,
      scheduleHeartbeat: true,
      onHeartbeat: () => {
        heartbeatExecutions += 1;
      },
    });

    // Enqueue two heartbeat jobs through pg-boss and wait for worker completion
    await jobsService.send(SYSTEM_HEARTBEAT_JOB, { source: 'integration-test-1' });
    await jobsService.send(SYSTEM_HEARTBEAT_JOB, { source: 'integration-test-2' });

    const deadline = Date.now() + 15000;
    while (heartbeatExecutions < 2 && Date.now() < deadline) {
      await new Promise((resolve) => setTimeout(resolve, 200));
    }
    expect(heartbeatExecutions).toBeGreaterThanOrEqual(2);

    // Transactional delayed job: rolled back transaction persists nothing; committed transaction persists job
    const rollbackKey = `rb-${randomUUID()}`;
    await expect(
      prisma.$transaction(async (tx) => {
        await jobsService.scheduleDelayedInTransaction(
          tx,
          SYSTEM_HEARTBEAT_JOB,
          { source: 'rollback-test' },
          60,
          { singletonKey: rollbackKey },
        );
        throw new Error('Force rollback');
      }),
    ).rejects.toThrow('Force rollback');

    const rolledBackRows = await prisma.$queryRaw<Array<{ id: string }>>`
      SELECT id FROM pgboss.job WHERE singleton_key = ${rollbackKey}
    `;
    expect(rolledBackRows).toHaveLength(0);

    const commitKey = `cm-${randomUUID()}`;
    const committedJobId = await prisma.$transaction(async (tx) => {
      return jobsService.scheduleDelayedInTransaction(
        tx,
        SYSTEM_HEARTBEAT_JOB,
        { source: 'commit-test' },
        60,
        { singletonKey: commitKey },
      );
    });
    expect(committedJobId).toBeTruthy();

    const committedRows = await prisma.$queryRaw<Array<{ id: string }>>`
      SELECT id FROM pgboss.job WHERE singleton_key = ${commitKey}
    `;
    expect(committedRows).toHaveLength(1);
  });
});
