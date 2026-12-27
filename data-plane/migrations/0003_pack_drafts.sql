CREATE TABLE IF NOT EXISTS plane.pack_drafts (
  tenant_id text NOT NULL,
  domain text NOT NULL,
  pack_yaml text NOT NULL,
  models jsonb NOT NULL,
  updated_by text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, domain)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON plane.pack_drafts TO plane_api, plane_worker;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'plane_runtime') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON plane.pack_drafts TO plane_runtime;
  END IF;
END$$;
GRANT SELECT ON plane.pack_drafts TO plane_backup;

INSERT INTO plane.schema_migrations(version) VALUES ('0003_pack_drafts') ON CONFLICT DO NOTHING;
