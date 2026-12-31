-- Discover stores primary keys and foreign keys beside columns. No rows.

ALTER TABLE plane.streams
  ADD COLUMN IF NOT EXISTS primary_key jsonb NOT NULL DEFAULT '[]'::jsonb;

ALTER TABLE plane.streams
  ADD COLUMN IF NOT EXISTS foreign_keys jsonb NOT NULL DEFAULT '[]'::jsonb;

INSERT INTO plane.schema_migrations(version) VALUES ('0014_stream_keys') ON CONFLICT DO NOTHING;
