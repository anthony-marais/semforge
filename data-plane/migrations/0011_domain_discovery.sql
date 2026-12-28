-- V2: Domain Discovery stores new domain drafts beside pack candidates.

ALTER TABLE plane.ontology_runs
  ADD COLUMN IF NOT EXISTS domain_candidates jsonb NOT NULL DEFAULT '[]'::jsonb;

INSERT INTO plane.schema_migrations(version) VALUES ('0011_domain_discovery') ON CONFLICT DO NOTHING;
