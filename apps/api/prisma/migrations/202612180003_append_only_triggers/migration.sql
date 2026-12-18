-- Migration 3: Enforce append-only immutability on audit_logs and settings_history (PLAT-3, ARCHITECTURE.md §6)
-- Reversible via DROP TRIGGER trg_audit_logs_append_only ON audit_logs; DROP TRIGGER trg_settings_history_append_only ON settings_history; DROP FUNCTION prevent_append_only_mutation();

CREATE OR REPLACE FUNCTION prevent_append_only_mutation()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'Table % is append-only; % operations are forbidden', TG_TABLE_NAME, TG_OP
    USING ERRCODE = '42501';
END;
$$;

CREATE TRIGGER trg_audit_logs_append_only
  BEFORE UPDATE OR DELETE ON "audit_logs"
  FOR EACH ROW
  EXECUTE FUNCTION prevent_append_only_mutation();

CREATE TRIGGER trg_settings_history_append_only
  BEFORE UPDATE OR DELETE ON "settings_history"
  FOR EACH ROW
  EXECUTE FUNCTION prevent_append_only_mutation();
