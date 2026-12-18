import { BadRequestException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  isSettingKey,
  SETTINGS_REGISTRY,
  SettingScopeType,
  validateSettingValue,
  type SettingKey,
  type SettingValue,
} from '@zevi/shared';
import { AuditService } from '../audit/audit.service';
import { getRequestId } from '../logging/request-context';
import { PrismaService } from '../prisma/prisma.service';

export interface SettingScope {
  scopeType: SettingScopeType;
  scopeId?: string | null;
}

export interface SetSettingContext extends SettingScope {
  ip?: string | null;
  requestId?: string | null;
}

interface CacheEntry {
  value: unknown;
  expiresAt: number;
}

interface LockedSettingRow {
  id: string;
  value: unknown;
  version: number;
}

const CACHE_TTL_MS = 30_000;

@Injectable()
export class SettingsService {
  private readonly cache = new Map<string, CacheEntry>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  async get<K extends SettingKey>(key: K, scope?: SettingScope): Promise<SettingValue<K>> {
    this.assertKnownKey(key);

    const normalizedScopeType = scope?.scopeType ?? SettingScopeType.GLOBAL;
    const normalizedScopeId =
      normalizedScopeType === SettingScopeType.GLOBAL ? null : (scope?.scopeId ?? null);

    const cacheKey = this.buildCacheKey(key, normalizedScopeType, normalizedScopeId);
    const cached = this.cache.get(cacheKey);
    const now = Date.now();
    if (cached && now < cached.expiresAt) {
      return cached.value as SettingValue<K>;
    }

    let rawValue: unknown;
    let found = false;

    if (normalizedScopeType !== SettingScopeType.GLOBAL) {
      const scopedRow = await this.prisma.setting.findFirst({
        where: {
          key,
          scopeType: normalizedScopeType,
          scopeId: normalizedScopeId,
        },
        select: { value: true },
      });
      if (scopedRow) {
        rawValue = scopedRow.value;
        found = true;
      }
    }

    if (!found) {
      const globalRow = await this.prisma.setting.findFirst({
        where: {
          key,
          scopeType: SettingScopeType.GLOBAL,
          scopeId: null,
        },
        select: { value: true },
      });
      if (globalRow) {
        rawValue = globalRow.value;
        found = true;
      }
    }

    if (!found) {
      rawValue = SETTINGS_REGISTRY[key].defaultValue;
    }

    const validated = validateSettingValue(key, rawValue);
    this.cache.set(cacheKey, {
      value: validated,
      expiresAt: now + CACHE_TTL_MS,
    });

    return validated;
  }

  async getMany<K extends readonly SettingKey[]>(
    keys: K,
    scope?: SettingScope,
  ): Promise<{ [P in K[number]]: SettingValue<P> }> {
    const entries = await Promise.all(
      keys.map(async (key) => [key, await this.get(key, scope)] as const),
    );
    return Object.fromEntries(entries) as { [P in K[number]]: SettingValue<P> };
  }

  async set<K extends SettingKey>(
    key: K,
    value: unknown,
    actor: string | null,
    reason: string,
    context?: Partial<SetSettingContext>,
  ): Promise<{ key: K; value: SettingValue<K>; version: number }> {
    this.assertKnownKey(key);

    if (typeof reason !== 'string' || reason.trim().length === 0) {
      throw new BadRequestException({
        code: 'VALIDATION_ERROR',
        message: 'A non-empty reason is required when updating a setting',
      });
    }

    const validatedValue = validateSettingValue(key, value);
    const scopeType = context?.scopeType ?? SettingScopeType.GLOBAL;
    const scopeId = scopeType === SettingScopeType.GLOBAL ? null : (context?.scopeId ?? null);

    if (scopeType !== SettingScopeType.GLOBAL && !scopeId) {
      throw new BadRequestException({
        code: 'VALIDATION_ERROR',
        message: `scopeId is required for scopeType ${scopeType}`,
      });
    }

    const requestId = context?.requestId ?? getRequestId() ?? null;
    const ip = context?.ip ?? null;
    const jsonValue = validatedValue as Prisma.InputJsonValue;

    const updated = await this.prisma.$transaction(async (tx) => {
      const existingRows = await tx.$queryRaw<LockedSettingRow[]>`
        SELECT "id", "value", "version"
        FROM "settings"
        WHERE "key" = ${key}
          AND "scope_type" = ${scopeType}
          AND "scope_id" IS NOT DISTINCT FROM ${scopeId}::uuid
        FOR UPDATE
      `;

      const existing = existingRows[0];
      let settingId: string;
      let nextVersion: number;
      const oldValue = existing ? existing.value : null;

      if (existing) {
        nextVersion = existing.version + 1;
        const row = await tx.setting.update({
          where: { id: existing.id },
          data: {
            value: jsonValue,
            version: nextVersion,
            updatedBy: actor,
          },
          select: { id: true },
        });
        settingId = row.id;
      } else {
        nextVersion = 1;
        const row = await tx.setting.create({
          data: {
            key,
            scopeType,
            scopeId,
            value: jsonValue,
            version: nextVersion,
            updatedBy: actor,
          },
          select: { id: true },
        });
        settingId = row.id;
      }

      await tx.settingsHistory.create({
        data: {
          settingKey: key,
          scopeType,
          scopeId,
          oldValue: oldValue !== null ? (oldValue as Prisma.InputJsonValue) : Prisma.JsonNull,
          newValue: jsonValue,
          version: nextVersion,
          changedBy: actor,
          reason: reason.trim(),
        },
      });

      await this.auditService.write(
        {
          actor,
          action: existing ? 'SETTING_UPDATED' : 'SETTING_CREATED',
          entity: 'settings',
          entityId: settingId,
          before: existing
            ? { key, scopeType, scopeId, value: oldValue, version: existing.version }
            : null,
          after: {
            key,
            scopeType,
            scopeId,
            value: validatedValue,
            version: nextVersion,
            reason: reason.trim(),
          },
          ip,
          requestId,
        },
        tx,
      );

      return { id: settingId, version: nextVersion };
    });

    this.invalidateCacheForKey(key, scopeType, scopeId);

    return {
      key,
      value: validatedValue,
      version: updated.version,
    };
  }

  invalidateCache(key?: SettingKey): void {
    if (!key) {
      this.cache.clear();
      return;
    }
    const prefix = `${key}::`;
    for (const cacheKey of this.cache.keys()) {
      if (cacheKey.startsWith(prefix)) {
        this.cache.delete(cacheKey);
      }
    }
  }

  private invalidateCacheForKey(
    key: SettingKey,
    scopeType: SettingScopeType,
    scopeId: string | null,
  ): void {
    if (scopeType === SettingScopeType.GLOBAL) {
      // Scoped entries may inherit GLOBAL fallback, so invalidate all entries for this key.
      this.invalidateCache(key);
      return;
    }
    this.cache.delete(this.buildCacheKey(key, scopeType, scopeId));
  }

  private assertKnownKey(key: string): asserts key is SettingKey {
    if (!isSettingKey(key)) {
      throw new BadRequestException({
        code: 'UNKNOWN_SETTING_KEY',
        message: `Unknown setting key "${key}"`,
      });
    }
  }

  private buildCacheKey(
    key: SettingKey,
    scopeType: SettingScopeType,
    scopeId: string | null,
  ): string {
    return `${key}::${scopeType}::${scopeId ?? 'NULL'}`;
  }
}
