# Architectural & Implementation Decisions

## 2026-12-18 — Task 1: Foundation

1. **Test runner split (Jest for `apps/api`, Vitest for `packages/*`)**
   - `apps/api` uses Jest (`jest.config.cjs`, `ts-jest`, `supertest`, `@nestjs/testing`) because NestJS decorator metadata (`emitDecoratorMetadata`) and Nest testing utilities integrate natively with Jest.
   - `packages/shared` and `packages/i18n` use Vitest (`vitest.config.ts`) for fast zero-boilerplate unit testing of pure TypeScript modules.

2. **PostgreSQL + PostGIS Docker image pinning & separate test DB**
   - Pinned `postgis/postgis:16-3.4` in `docker-compose.yml` and `.github/workflows/ci.yml` for reproducible PostgreSQL 16 + PostGIS 3.4 behavior across local dev and CI.
   - Created `zevi_test` via `docker/postgres/init-test-db.sql` mounted in `/docker-entrypoint-initdb.d/` so developers get both `zevi` (dev) and `zevi_test` (integration tests) from a single `docker compose up -d` without needing two Postgres instances.

3. **Settings uniqueness with `NULL` `scope_id`**
   - PostgreSQL 15+ supports `CREATE UNIQUE INDEX ... NULLS NOT DISTINCT`. Migration `202612180002_core_tables` creates `"settings_key_scope_type_scope_id_key"` with `NULLS NOT DISTINCT` on `(key, scope_type, scope_id)` so two `GLOBAL` rows (`scope_id IS NULL`) for the same key cannot coexist.
   - `SettingsService.set` locks the target row using `SELECT ... WHERE scope_id IS NOT DISTINCT FROM $3::uuid FOR UPDATE` inside `prisma.$transaction` to prevent concurrent version-increment races.

4. **Deferred foreign keys to `users`**
   - The `users` table does not exist in Task 1 (deferred to Task 2 / auth). `settings.updated_by`, `settings_history.changed_by`, and `audit_logs.actor_id` are plain nullable `UUID` columns annotated with `TODO(task-2): add FK to users`.

5. **Transactional delayed jobs with `pg-boss` (no separate outbox table)**
   - Inspected `pg-boss@10.4.2`: `boss.send(name, data, { db, startAfter })` natively accepts a `PgBoss.Db` adapter (`{ executeSql(text, values) }`) for `INSERT ... RETURNING id`.
   - `JobsService.scheduleDelayedInTransaction(tx, name, data, delaySeconds, options)` wraps Prisma's `tx.$queryRawUnsafe` in a `PgBoss.Db` adapter so delayed job rows commit or roll back atomically inside the exact same PostgreSQL transaction as business writes, avoiding a separate outbox polling table.
   - `start:server` runs pg-boss with `schedule: false, supervise: false` (client-only enqueueing), while `start:worker` runs `schedule: true, supervise: true` and executes `system.heartbeat`.

6. **Integer paise in TypeScript vs `BIGINT` in PostgreSQL**
   - `packages/shared/src/money.ts` uses safe integer `number` (`Number.isSafeInteger`, up to ~₹90 trillion) for JSON/Zod compatibility across API and clients, while using `BigInt` internally in `addPaise`, `rupeesToPaise`, and `mulBps` to prevent intermediate overflow or IEEE-754 floating-point drift. Database `_paise` columns use `BIGINT`.

7. **Settings Registry split for rolling hold windows & `commission_bps_by_category`**
   - `BUSINESS_RULES.md` §14 lists `late_cancel_hold_count and window` (`3 in 30 days`) and `failed_delivery_hold_count and window` (`2 in 30 days`). These are modeled as explicit typed keys: `late_cancel_hold_count`, `late_cancel_hold_window_days`, `failed_delivery_hold_count`, `failed_delivery_hold_window_days`.
   - `commission_bps_by_category` is structured as `{ defaultBps: 0, byCategory: {} }` so a single setting handles both the launch default (`0` bps) and future per-category overrides.
   - `platform_hours` is structured as `{ open: '07:00', close: '22:00', timezone: 'Asia/Kolkata' }`.

8. **Dependency justifications**
   - `@nestjs/*`, `reflect-metadata`, `rxjs`, `express`: Required NestJS modular monolith runtime, HTTP body-limit middleware, and throttling (`@nestjs/throttler`).
   - `helmet`: HTTP security headers middleware.
   - `pino`: Structured JSON logging with key redaction and low overhead.
   - `@prisma/client`, `prisma`: Required ORM and migration toolchain (`ARCHITECTURE.md` §2).
   - `pg`, `pg-boss`: Required PostgreSQL driver and Postgres-backed job queue (`ARCHITECTURE.md` §2).
   - `zod`: Required schema validation shared between API and packages.
   - `intl-messageformat`: Standard ICU MessageFormat engine for Bengali and English pluralization in `@zevi/i18n`.
   - `tsx`: TypeScript runner for `prisma/seed.ts`.
   - `jest`, `ts-jest`, `supertest`, `vitest`: Required test runners for API and packages.
   - `eslint`, `prettier`, `turbo`, `typescript`, `typescript-eslint`: Monorepo build, linting, formatting, and strict typechecking.

9. **Audit log redaction strategy**
   - `AuditService.write` recursively redacts keys matching `/password|token|secret|otp/i` or `code`-suffixed sensitive keys (`code`, `otpCode`, `emailCode`, `deliveryCode`, `auth_code`) while preserving diagnostic enum fields (`reasonCode`, `statusCode`, `errorCode`).

10. **Cross-platform Node scripts, secret scanning, and GitHub Actions pinning**

- `scripts/with-test-env.mjs`, `scripts/health-check.mjs`, `scripts/scan-secrets.mjs`, and `scripts/verify.mjs` use built-in Node.js APIs (`node:child_process`, `node:fs`, `fetch`) instead of shell-specific `VAR=value` syntax or `curl`, so every script works identically in Windows PowerShell and bash without adding extra runtime dependencies.
- CI runs `gitleaks/gitleaks-action@v2` (open-source secret & git-history scanner) alongside `pnpm scan:secrets`.
- Third-party GitHub Actions (`actions/checkout@v4`, `gitleaks/gitleaks-action@v2`, `pnpm/action-setup@v4`, `actions/setup-node@v4`) are pinned to major version tags because full commit SHAs could not be verified without network git lookups.
- `.gitattributes` enforces `* text=auto eol=lf` (with binary rules for images and fonts) and `.prettierrc` enforces `"endOfLine": "lf"` to prevent Windows CRLF noise across diffs.

10. **Cross-platform Node scripts, secret scanning, and GitHub Actions pinning**
   - `scripts/with-test-env.mjs`, `scripts/health-check.mjs`, `scripts/scan-secrets.mjs`, and `scripts/verify.mjs` use built-in Node.js APIs (`node:child_process`, `node:fs`, `fetch`) instead of shell-specific `VAR=value` syntax or `curl`, so every script works identically in Windows PowerShell and bash without adding extra runtime dependencies.
   - CI runs `gitleaks/gitleaks-action@v2` (open-source secret & git-history scanner) alongside `pnpm scan:secrets`.
   - Third-party GitHub Actions (`actions/checkout@v4`, `gitleaks/gitleaks-action@v2`, `pnpm/action-setup@v4`, `actions/setup-node@v4`) are pinned to major version tags because full commit SHAs could not be verified without network git lookups.
   - `.gitattributes` enforces `* text=auto eol=lf` (with binary rules for images and fonts) and `.prettierrc` enforces `"endOfLine": "lf"` to prevent Windows CRLF noise across diffs.
