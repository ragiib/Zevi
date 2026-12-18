-- Migration 2: Core platform tables (settings, settings_history, audit_logs)

CREATE TABLE "settings" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "key" TEXT NOT NULL,
  "scope_type" TEXT NOT NULL DEFAULT 'GLOBAL',
  "scope_id" UUID,
  "value" JSONB NOT NULL,
  "version" INTEGER NOT NULL DEFAULT 1,
  -- TODO(task-2): add FK to users(id)
  "updated_by" UUID,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "settings_pkey" PRIMARY KEY ("id")
);

-- PostgreSQL 15+ NULLS NOT DISTINCT guarantees only one GLOBAL row (scope_id IS NULL) per (key, scope_type)
CREATE UNIQUE INDEX "settings_key_scope_type_scope_id_key"
  ON "settings" ("key", "scope_type", "scope_id") NULLS NOT DISTINCT;

CREATE TABLE "settings_history" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "setting_key" TEXT NOT NULL,
  "scope_type" TEXT NOT NULL,
  "scope_id" UUID,
  "old_value" JSONB,
  "new_value" JSONB NOT NULL,
  "version" INTEGER NOT NULL,
  -- TODO(task-2): add FK to users(id)
  "changed_by" UUID,
  "reason" TEXT,
  "changed_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "settings_history_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "settings_history_lookup_idx"
  ON "settings_history" ("setting_key", "scope_type", "scope_id", "version");

CREATE TABLE "audit_logs" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  -- TODO(task-2): add FK to users(id)
  "actor_id" UUID,
  "action" TEXT NOT NULL,
  "entity" TEXT NOT NULL,
  "entity_id" TEXT NOT NULL,
  "before" JSONB,
  "after" JSONB,
  "ip" TEXT,
  "request_id" TEXT,
  "at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "audit_logs_entity_idx" ON "audit_logs" ("entity", "entity_id");
CREATE INDEX "audit_logs_actor_idx" ON "audit_logs" ("actor_id");
CREATE INDEX "audit_logs_at_idx" ON "audit_logs" ("at");
