-- V2 tranche 6: ontology proposals stay drafts until a human activates a pack.

CREATE TABLE IF NOT EXISTS plane.ontology_runs (
  run_id uuid PRIMARY KEY,
  tenant_id text NOT NULL REFERENCES plane.tenants,
  status text NOT NULL CHECK (status IN ('succeeded','failed')),
  claims jsonb NOT NULL,
  ossie_draft jsonb NOT NULL,
  pack_candidates jsonb NOT NULL,
  created_by text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS ontology_runs_tenant_idx
  ON plane.ontology_runs (tenant_id, created_at DESC);

GRANT SELECT, INSERT, UPDATE, DELETE ON plane.ontology_runs TO plane_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON plane.ontology_runs TO plane_api, plane_worker;

INSERT INTO plane.schema_migrations(version) VALUES ('0007_ontology') ON CONFLICT DO NOTHING;
