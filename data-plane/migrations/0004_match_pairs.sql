CREATE TABLE IF NOT EXISTS plane.match_pairs (
  tenant_id text NOT NULL,
  domain text NOT NULL,
  left_id text NOT NULL,
  right_id text NOT NULL,
  status text NOT NULL CHECK (status IN ('proposed','accepted','refused')),
  reason text NOT NULL,
  left_name text,
  right_name text,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, domain, left_id, right_id)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON plane.match_pairs TO plane_api, plane_worker;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'plane_runtime') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON plane.match_pairs TO plane_runtime;
  END IF;
END$$;
