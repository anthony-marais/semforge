CREATE EXTENSION IF NOT EXISTS pgcrypto;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'plane_owner') THEN
    CREATE ROLE plane_owner LOGIN PASSWORD 'atelier-plane-owner' CREATEROLE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'plane_api') THEN
    CREATE ROLE plane_api LOGIN PASSWORD 'atelier-plane-api';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'plane_worker') THEN
    CREATE ROLE plane_worker LOGIN PASSWORD 'atelier-plane-worker';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'plane_backup') THEN
    CREATE ROLE plane_backup LOGIN PASSWORD 'atelier-plane-backup';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'bi_readers') THEN
    CREATE ROLE bi_readers NOLOGIN;
  END IF;
END$$;

CREATE SCHEMA IF NOT EXISTS plane;

CREATE TABLE IF NOT EXISTS plane.schema_migrations (
  version text PRIMARY KEY,
  applied_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS plane.tenants (
  tenant_id text PRIMARY KEY CHECK (tenant_id ~ '^t[a-z0-9]{11}$'),
  status text NOT NULL CHECK (status IN ('active','erasing','erased')),
  created_at timestamptz NOT NULL DEFAULT now(),
  erased_at timestamptz,
  erased_by text
);

CREATE TABLE IF NOT EXISTS plane.connections (
  connection_id uuid PRIMARY KEY,
  tenant_id text NOT NULL REFERENCES plane.tenants,
  connector text NOT NULL CHECK (connector IN ('postgres','stripe','csv','hubspot','mysql','documents')),
  name text NOT NULL,
  config jsonb NOT NULL,
  secret bytea,
  secret_key_version smallint,
  last_test_at timestamptz,
  last_test_code text,
  created_by text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, name)
);

CREATE TABLE IF NOT EXISTS plane.streams (
  connection_id uuid NOT NULL REFERENCES plane.connections ON DELETE CASCADE,
  stream text NOT NULL,
  selected boolean NOT NULL DEFAULT false,
  mode text NOT NULL DEFAULT 'full' CHECK (mode IN ('full','append')),
  cursor_column text,
  cursor_value text,
  sensitive_columns text[] NOT NULL DEFAULT '{}',
  columns jsonb NOT NULL,
  discovered_at timestamptz NOT NULL,
  PRIMARY KEY (connection_id, stream)
);

CREATE TABLE IF NOT EXISTS plane.uploads (
  upload_id uuid PRIMARY KEY,
  tenant_id text NOT NULL,
  filename text NOT NULL,
  size_bytes bigint NOT NULL,
  status text NOT NULL CHECK (status IN ('pending','received','loaded','expired')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS plane.extracts (
  extract_id uuid PRIMARY KEY,
  tenant_id text NOT NULL,
  connection_id uuid NOT NULL,
  stream text NOT NULL,
  run_id uuid NOT NULL,
  extracted_at timestamptz NOT NULL,
  status text NOT NULL CHECK (status IN ('landed','rejected')),
  reject_code text,
  row_count bigint NOT NULL,
  byte_count bigint NOT NULL,
  schema_hash text NOT NULL,
  manifest_key text NOT NULL
);

CREATE TABLE IF NOT EXISTS plane.activations (
  tenant_id text NOT NULL,
  domain text NOT NULL,
  status text NOT NULL CHECK (status IN ('active','inactive')),
  signed_version int,
  activated_by text NOT NULL,
  activated_at timestamptz NOT NULL,
  PRIMARY KEY (tenant_id, domain)
);

CREATE TABLE IF NOT EXISTS plane.schedules (
  tenant_id text NOT NULL,
  domain text NOT NULL,
  cadence text NOT NULL CHECK (cadence IN ('manual','daily','hourly')),
  at_time time,
  timezone text NOT NULL,
  next_due_at timestamptz,
  PRIMARY KEY (tenant_id, domain)
);

CREATE TABLE IF NOT EXISTS plane.definitions (
  tenant_id text NOT NULL,
  domain text NOT NULL,
  version int NOT NULL,
  status text NOT NULL CHECK (status IN ('draft','signed','superseded')),
  pack_version text NOT NULL,
  bindings jsonb NOT NULL,
  parameters jsonb NOT NULL,
  metrics_meta jsonb NOT NULL,
  content_hash text NOT NULL,
  created_by text NOT NULL,
  created_at timestamptz NOT NULL,
  signed_by text,
  signed_at timestamptz,
  PRIMARY KEY (tenant_id, domain, version)
);
CREATE UNIQUE INDEX IF NOT EXISTS one_draft ON plane.definitions (tenant_id, domain) WHERE status = 'draft';

CREATE TABLE IF NOT EXISTS plane.gold_batches (
  batch_id uuid PRIMARY KEY,
  tenant_id text NOT NULL,
  domain text NOT NULL,
  run_id uuid NOT NULL,
  definition_version int NOT NULL,
  content_hash text NOT NULL,
  extract_ids uuid[] NOT NULL,
  tests jsonb NOT NULL,
  row_counts jsonb NOT NULL,
  built_at timestamptz NOT NULL,
  status text NOT NULL CHECK (status IN ('draft','live','prev','discarded')),
  fingerprints jsonb NOT NULL DEFAULT '{}'::jsonb,
  build_meta jsonb NOT NULL DEFAULT '{}'::jsonb
);

CREATE TABLE IF NOT EXISTS plane.runs (
  run_id uuid PRIMARY KEY,
  tenant_id text NOT NULL,
  kind text NOT NULL CHECK (kind IN ('load','build')),
  connection_id uuid,
  domain text,
  target text CHECK (target IN ('draft','live')),
  payload jsonb NOT NULL,
  depends_on uuid[] NOT NULL DEFAULT '{}',
  status text NOT NULL CHECK (status IN ('queued','running','succeeded','failed','cancelled')),
  step text,
  attempts int NOT NULL DEFAULT 0,
  max_attempts int NOT NULL DEFAULT 5,
  next_attempt_at timestamptz NOT NULL DEFAULT now(),
  cancel_requested boolean NOT NULL DEFAULT false,
  error_code text,
  error_detail text,
  requested_by text NOT NULL,
  trace_id text,
  worker_id text,
  heartbeat_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  started_at timestamptz,
  finished_at timestamptz
);

CREATE TABLE IF NOT EXISTS plane.run_logs (
  run_id uuid,
  seq int,
  at timestamptz,
  level text,
  message text,
  data jsonb,
  PRIMARY KEY (run_id, seq)
);

CREATE TABLE IF NOT EXISTS plane.outbox (
  event_id uuid PRIMARY KEY,
  tenant_id text NOT NULL,
  type text NOT NULL,
  payload jsonb NOT NULL,
  status text NOT NULL CHECK (status IN ('pending','delivered','dead')),
  attempts int NOT NULL DEFAULT 0,
  next_attempt_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  delivered_at timestamptz
);

CREATE TABLE IF NOT EXISTS plane.identity_pairs (
  tenant_id text NOT NULL,
  domain text NOT NULL,
  left_id text NOT NULL,
  right_id text NOT NULL,
  relation text NOT NULL CHECK (relation IN ('same','narrower','unresolved')),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, domain, left_id, right_id)
);

CREATE TABLE IF NOT EXISTS plane.tenant_usage (
  tenant_id text,
  day date,
  runs int DEFAULT 0,
  compute_ms bigint DEFAULT 0,
  bytes_stored bigint DEFAULT 0,
  queries int DEFAULT 0,
  assistant_questions int DEFAULT 0,
  PRIMARY KEY (tenant_id, day)
);

CREATE OR REPLACE FUNCTION plane.open_tenant_roles(p_tenant text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  IF p_tenant !~ '^t[a-z0-9]{11}$' THEN
    RAISE EXCEPTION 'bad tenant';
  END IF;
  EXECUTE format('CREATE SCHEMA IF NOT EXISTS %I', 'g_' || p_tenant);
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'g_' || p_tenant || '_live') THEN
    EXECUTE format('CREATE ROLE %I NOLOGIN', 'g_' || p_tenant || '_live');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'g_' || p_tenant || '_draft') THEN
    EXECUTE format('CREATE ROLE %I NOLOGIN', 'g_' || p_tenant || '_draft');
  END IF;
  EXECUTE format('GRANT %I TO plane_api', 'g_' || p_tenant || '_live');
  EXECUTE format('GRANT %I TO plane_api', 'g_' || p_tenant || '_draft');
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'plane_runtime') THEN
    EXECUTE format('GRANT %I TO plane_runtime', 'g_' || p_tenant || '_live');
    EXECUTE format('GRANT %I TO plane_runtime', 'g_' || p_tenant || '_draft');
  END IF;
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
END$$;

GRANT CREATE ON DATABASE plane TO plane_api, plane_worker;
GRANT USAGE, CREATE ON SCHEMA plane TO plane_api, plane_worker, plane_backup;
ALTER ROLE plane_api WITH NOSUPERUSER;
ALTER ROLE plane_worker WITH NOSUPERUSER;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA plane TO plane_api, plane_worker;
GRANT SELECT ON ALL TABLES IN SCHEMA plane TO plane_backup;
GRANT EXECUTE ON FUNCTION plane.open_tenant_roles(text) TO plane_api, plane_worker;
GRANT EXECUTE ON FUNCTION plane.drop_tenant_roles(text) TO plane_api, plane_worker;
ALTER DEFAULT PRIVILEGES IN SCHEMA plane GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO plane_api, plane_worker;

INSERT INTO plane.schema_migrations(version) VALUES ('0001_init') ON CONFLICT DO NOTHING;
