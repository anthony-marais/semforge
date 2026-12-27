-- V2 follow-up: Power BI login role, live Gold only.

CREATE OR REPLACE FUNCTION plane.ensure_bi_role(p_tenant text, p_password text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
  bi_role text := 'g_' || p_tenant || '_bi';
  live_role text := 'g_' || p_tenant || '_live';
  draft_role text := 'g_' || p_tenant || '_draft';
  schema_name text;
BEGIN
  IF p_tenant !~ '^t[a-z0-9]{11}$' THEN
    RAISE EXCEPTION 'bad tenant';
  END IF;
  IF p_password IS NULL OR length(p_password) < 8 THEN
    RAISE EXCEPTION 'bad password';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = bi_role) THEN
    EXECUTE format('CREATE ROLE %I LOGIN PASSWORD %L NOSUPERUSER NOCREATEDB NOCREATEROLE CONNECTION LIMIT 5', bi_role, p_password);
  ELSE
    EXECUTE format('ALTER ROLE %I LOGIN PASSWORD %L NOSUPERUSER NOCREATEDB NOCREATEROLE CONNECTION LIMIT 5', bi_role, p_password);
  END IF;
  EXECUTE format('ALTER ROLE %I SET statement_timeout = %L', bi_role, '60s');
  EXECUTE format('GRANT %I TO %I', live_role, bi_role);
  EXECUTE format('GRANT bi_readers TO %I', bi_role);
  EXECUTE format('REVOKE %I FROM %I', draft_role, bi_role);
  FOR schema_name IN
    SELECT nspname FROM pg_namespace
    WHERE nspname LIKE 'g_' || p_tenant || '\_\_%' ESCAPE '\'
      AND nspname NOT LIKE '%\_\_draft' ESCAPE '\'
      AND nspname NOT LIKE '%\_\_prev' ESCAPE '\'
      AND nspname NOT LIKE '%\_\_next' ESCAPE '\'
  LOOP
    EXECUTE format('GRANT USAGE ON SCHEMA %I TO %I', schema_name, bi_role);
    EXECUTE format('GRANT SELECT ON ALL TABLES IN SCHEMA %I TO %I', schema_name, bi_role);
  END LOOP;
  EXECUTE format('GRANT CONNECT ON DATABASE plane TO %I', bi_role);
  FOR schema_name IN
    SELECT nspname FROM pg_namespace
    WHERE nspname LIKE 'g_' || p_tenant || '%\_\_draft' ESCAPE '\'
  LOOP
    EXECUTE format('REVOKE ALL ON SCHEMA %I FROM %I', schema_name, bi_role);
  END LOOP;
END$$;

CREATE OR REPLACE FUNCTION plane.drop_tenant_roles(p_tenant text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE r record;
BEGIN
  IF p_tenant !~ '^t[a-z0-9]{11}$' THEN
    RAISE EXCEPTION 'bad tenant';
  END IF;
  FOR r IN SELECT nspname FROM pg_namespace WHERE nspname LIKE 'g_' || p_tenant || '%' LOOP
    EXECUTE format('DROP SCHEMA IF EXISTS %I CASCADE', r.nspname);
  END LOOP;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'g_' || p_tenant || '_bi') THEN
    EXECUTE format('DROP OWNED BY %I', 'g_' || p_tenant || '_bi');
    EXECUTE format('DROP ROLE %I', 'g_' || p_tenant || '_bi');
  END IF;
END$$;

GRANT EXECUTE ON FUNCTION plane.ensure_bi_role(text, text) TO plane_api, plane_worker, plane_runtime;

INSERT INTO plane.schema_migrations(version) VALUES ('0009_bi_role') ON CONFLICT DO NOTHING;
