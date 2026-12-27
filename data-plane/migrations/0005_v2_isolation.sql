-- V2 tranche 1: tenant-scoped run logs, shared runtime role, no SUPERUSER.

ALTER TABLE plane.run_logs ADD COLUMN IF NOT EXISTS tenant_id text;

UPDATE plane.run_logs AS logs
SET tenant_id = runs.tenant_id
FROM plane.runs AS runs
WHERE logs.run_id = runs.run_id AND logs.tenant_id IS NULL;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'plane_runtime') THEN
    CREATE ROLE plane_runtime NOLOGIN;
  END IF;
END$$;

GRANT plane_runtime TO plane_api, plane_worker;
GRANT CREATE ON DATABASE plane TO plane_runtime;
GRANT USAGE, CREATE ON SCHEMA plane TO plane_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA plane TO plane_runtime;
ALTER DEFAULT PRIVILEGES IN SCHEMA plane GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO plane_runtime;
GRANT EXECUTE ON FUNCTION plane.open_tenant_roles(text) TO plane_runtime;
GRANT EXECUTE ON FUNCTION plane.drop_tenant_roles(text) TO plane_runtime;

DO $$
DECLARE r record;
BEGIN
  FOR r IN SELECT rolname FROM pg_roles WHERE rolname LIKE 'g_t%' LOOP
    EXECUTE format('GRANT %I TO plane_runtime', r.rolname);
    EXECUTE format('GRANT %I TO plane_api', r.rolname);
    EXECUTE format('GRANT %I TO plane_worker', r.rolname);
  END LOOP;
END$$;

ALTER ROLE plane_api WITH NOSUPERUSER;
ALTER ROLE plane_worker WITH NOSUPERUSER;

INSERT INTO plane.schema_migrations(version) VALUES ('0005_v2_isolation') ON CONFLICT DO NOTHING;
