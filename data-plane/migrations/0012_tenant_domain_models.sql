-- V2: tenant-owned domain models compiled from a retained Discovery candidate.

CREATE TABLE IF NOT EXISTS plane.domain_models (
  tenant_id text NOT NULL REFERENCES plane.tenants,
  domain text NOT NULL,
  version integer NOT NULL DEFAULT 1,
  status text NOT NULL CHECK (status IN ('draft', 'signed')),
  retained_from text,
  ontology jsonb NOT NULL,
  canonical jsonb NOT NULL,
  ossie jsonb NOT NULL,
  models jsonb NOT NULL,
  ontology_hash text NOT NULL,
  canonical_hash text NOT NULL,
  ossie_hash text NOT NULL,
  models_hash text NOT NULL,
  created_by text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, domain, version)
);

CREATE INDEX IF NOT EXISTS domain_models_tenant_domain_idx
  ON plane.domain_models (tenant_id, domain, status);

GRANT SELECT, INSERT, UPDATE, DELETE ON plane.domain_models TO plane_api, plane_worker;
GRANT SELECT ON plane.domain_models TO plane_backup;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'plane_runtime') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON plane.domain_models TO plane_runtime;
  END IF;
END$$;

INSERT INTO plane.schema_migrations(version) VALUES ('0012_tenant_domain_models') ON CONFLICT DO NOTHING;
