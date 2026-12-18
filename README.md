# Hyperlocal Multi-Shop Shopping & Delivery Platform

Production foundation monorepo (NestJS API + pg-boss worker, PostgreSQL + PostGIS via Prisma, shared business rules, and Bengali/English i18n).

## Prerequisites

- **Node.js**: `24.19.0` (pinned in [.nvmrc](.nvmrc); use `nvm use` or `fnm use`)
- **pnpm**: `10.34.10` (pinned via `packageManager` in [package.json](package.json))
- **Docker** & **Docker Compose** (for PostgreSQL 16 + PostGIS 3.4)

## One-time setup

1. Copy the environment template and adjust values if needed (never commit `.env`):

   **PowerShell (Windows):**

   ```powershell
   Copy-Item .env.example .env
   ```

   **bash (macOS / Linux):**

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

Apply migrations to the development database and test database:

```bash
pnpm --filter api prisma:migrate:deploy
pnpm db:test:migrate
```

Seed default platform settings into the development database (idempotent — safe to run repeatedly):

```bash
pnpm --filter api db:seed
```

## Running the API and Worker

Both processes run from the same built codebase (`apps/api`). Ensure `.env` exists before starting:

- **HTTP API server** (global prefix `/v1`, health endpoints at `/v1/health/live` and `/v1/health/ready`):

  ```bash
  pnpm --filter api start:server
  ```

- **Verify server readiness** (works identically in PowerShell and bash, no `curl` required):

  ```bash
  pnpm health:check
  ```

- **Background job worker** (`pg-boss`, includes `system.heartbeat` every minute):

  ```bash
  pnpm --filter api start:worker
  ```

## Running tests, lint, secret scan, and full verification

- **Unit tests (no database required)**:

  ```bash
  pnpm test:unit
  ```

- **Integration tests (PostgreSQL + PostGIS test database)**:

  ```bash
  pnpm db:test:migrate
  pnpm test:integration
  ```

- **Lint, typecheck, formatting, and secret scan**:

  ```bash
  pnpm lint
  pnpm typecheck
  pnpm format:check
  pnpm scan:secrets
  ```

- **Full verification pipeline** (lint, typecheck, build, unit tests, integration tests, secret scan, `pnpm audit --audit-level=high`):

  ```bash
  pnpm verify
  ```

## Common problems

- **Startup fails with `Invalid environment configuration`**: Ensure `.env` exists (copied from `.env.example`) and `DATABASE_URL` and `CORS_ORIGINS` are valid. The API intentionally refuses to boot with missing or malformed configuration.
- **`pnpm health:check` or `GET /v1/health/ready` returns `503`**: Verify PostgreSQL is running (`docker compose ps`) and migrations (`202612180001_enable_extensions`) have been applied so PostGIS is enabled.
- **Port `5432` already in use**: Stop any conflicting local PostgreSQL instance or set `POSTGRES_PORT` in `.env` and update `DATABASE_URL` / `TEST_DATABASE_URL` accordingly.
- **`pnpm` build scripts skipped**: Run `pnpm install` from the repo root so `onlyBuiltDependencies` executes Prisma and esbuild setup scripts.
