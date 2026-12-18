# Hyperlocal Multi-Shop Shopping & Delivery Platform

Production foundation monorepo (NestJS API + pg-boss worker, PostgreSQL + PostGIS via Prisma, shared business rules, and Bengali/English i18n).

## Prerequisites

- **Node.js**: `24.19.0` (pinned in [.nvmrc](.nvmrc); use `nvm use` or `fnm use`)
- **pnpm**: `10.34.10` (pinned via `packageManager` in [package.json](package.json))
- **Docker** & **Docker Compose** (for PostgreSQL 16 + PostGIS 3.4)

## One-time setup

1. Copy the environment template and adjust values if needed (never commit `.env`):

   ```bash
   cp .env.example .env
   ```

2. Install dependencies and generate the Prisma Client:

   ```bash
   pnpm install
   pnpm --filter api prisma:generate
   ```

3. Build workspace packages:

   ```bash
   pnpm build
   ```

## Database (PostgreSQL + PostGIS)

Start the local PostGIS database (creates both `zevi` and `zevi_test` databases on port `5432`):

```bash
docker compose up -d
```

Apply all migrations:

```bash
pnpm --filter api prisma:migrate:deploy
```

Seed default platform settings (idempotent — safe to run repeatedly):

```bash
pnpm --filter api db:seed
```

## Running the API and Worker

Both processes run from the same built codebase (`apps/api`):

- **HTTP API server** (global prefix `/v1`, health endpoints at `/v1/health/live` and `/v1/health/ready`):

  ```bash
  pnpm --filter api start:server
  ```

- **Background job worker** (`pg-boss`, includes `system.heartbeat` every minute):

  ```bash
  pnpm --filter api start:worker
  ```

## Running tests, lint, and typecheck

- **Unit tests (no database required)**:

  ```bash
  pnpm test:unit
  ```

- **All tests (includes `apps/api` PostgreSQL + PostGIS integration tests)**:

  Set `DATABASE_URL` to your test database (`zevi_test`) and ensure migrations are applied first:

  ```bash
  DATABASE_URL=postgresql://postgres:postgres@localhost:5432/zevi_test?schema=public pnpm --filter api prisma:migrate:deploy
  DATABASE_URL=postgresql://postgres:postgres@localhost:5432/zevi_test?schema=public CORS_ORIGINS=http://localhost:3000 pnpm test
  ```

- **Lint & typecheck**:

  ```bash
  pnpm lint
  pnpm typecheck
  ```

## Common problems

- **Startup fails with `Invalid environment configuration`**: Ensure `.env` exists (copied from `.env.example`) and `DATABASE_URL` and `CORS_ORIGINS` are valid. The API intentionally refuses to boot with missing or malformed configuration.
- **`GET /v1/health/ready` returns `503`**: Verify PostgreSQL is running (`docker compose ps`) and migrations (`202612180001_enable_extensions`) have been applied so PostGIS is enabled.
- **Port `5432` already in use**: Stop any conflicting local PostgreSQL instance or set `POSTGRES_PORT` in `.env` and update `DATABASE_URL` accordingly.
- **`pnpm` build scripts skipped**: Run `pnpm install` from the repo root so `onlyBuiltDependencies` executes Prisma and esbuild setup scripts.
