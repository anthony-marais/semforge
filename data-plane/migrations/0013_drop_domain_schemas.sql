-- Drop Gold schemas for one retained domain. SECURITY DEFINER because the
-- worker owns schemas created during builds.

CREATE OR REPLACE FUNCTION plane.drop_domain_schemas(p_tenant text, p_domain text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE r record;
BEGIN
  IF p_tenant !~ '^t[a-z0-9]{11}$' THEN
    RAISE EXCEPTION 'bad tenant';
  END IF;
  IF p_domain !~ '^[a-z][a-z0-9_]{0,39}$' THEN
    RAISE EXCEPTION 'bad domain';
  END IF;
  FOR r IN
    SELECT nspname FROM pg_namespace
    WHERE nspname IN (
      'g_' || p_tenant || '__' || p_domain,
      'g_' || p_tenant || '__' || p_domain || '__draft',
      'g_' || p_tenant || '__' || p_domain || '__prev',
      'g_' || p_tenant || '__' || p_domain || '__next'
    )
  LOOP
    EXECUTE format('DROP SCHEMA IF EXISTS %I CASCADE', r.nspname);
  END LOOP;
END$$;

GRANT EXECUTE ON FUNCTION plane.drop_domain_schemas(text, text) TO plane_api, plane_worker;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'plane_runtime') THEN
    GRANT EXECUTE ON FUNCTION plane.drop_domain_schemas(text, text) TO plane_runtime;
  END IF;
END$$;

INSERT INTO plane.schema_migrations(version) VALUES ('0013_drop_domain_schemas') ON CONFLICT DO NOTHING;
