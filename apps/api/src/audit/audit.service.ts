import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

const REDACTED_VALUE = '[REDACTED]';
const SENSITIVE_KEY_PATTERN = /(password|token|secret|otp)/i;
const SENSITIVE_CODE_PATTERN = /(?:^|_)code$|(?:[A-Z]?Code)$/i;
const SAFE_CODE_KEYS = new Set([
  'reasoncode',
  'reason_code',
  'statuscode',
  'status_code',
  'errorcode',
  'error_code',
]);

function isSensitiveKey(key: string): boolean {
  const lower = key.toLowerCase();
  if (SAFE_CODE_KEYS.has(lower)) {
    return false;
  }
  return SENSITIVE_KEY_PATTERN.test(key) || SENSITIVE_CODE_PATTERN.test(key);
}

export function redactAuditPayload(value: unknown): unknown {
  if (value === null || value === undefined) {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => redactAuditPayload(item));
  }
  if (typeof value === 'object') {
    if (value instanceof Date) {
      return value.toISOString();
    }
    const input = value as Record<string, unknown>;
    const output: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(input)) {
      output[key] = isSensitiveKey(key) ? REDACTED_VALUE : redactAuditPayload(val);
    }
    return output;
  }
  return value;
}

export interface AuditWriteInput {
  actor?: string | null;
  action: string;
  entity: string;
  entityId: string;
  before?: unknown;
  after?: unknown;
  ip?: string | null;
  requestId?: string | null;
}

@Injectable()
export class AuditService {
  constructor(private readonly prisma: PrismaService) {}

  async write(input: AuditWriteInput, tx?: Prisma.TransactionClient): Promise<{ id: string }> {
    const db = tx ?? this.prisma;

    const beforeJson =
      input.before !== undefined && input.before !== null
        ? (redactAuditPayload(input.before) as Prisma.InputJsonValue)
        : Prisma.JsonNull;

    const afterJson =
      input.after !== undefined && input.after !== null
        ? (redactAuditPayload(input.after) as Prisma.InputJsonValue)
        : Prisma.JsonNull;

    const record = await db.auditLog.create({
      data: {
        actorId: input.actor ?? null,
        action: input.action,
        entity: input.entity,
        entityId: input.entityId,
        before: beforeJson,
        after: afterJson,
        ip: input.ip ?? null,
        requestId: input.requestId ?? null,
      },
      select: {
        id: true,
      },
    });

    return record;
  }
}
