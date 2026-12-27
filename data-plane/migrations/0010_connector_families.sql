-- V2: open connector catalog by family.

ALTER TABLE plane.connections DROP CONSTRAINT IF EXISTS connections_connector_check;
ALTER TABLE plane.connections
  ADD CONSTRAINT connections_connector_check
  CHECK (connector IN (
    'postgres','stripe','csv','hubspot','mysql','documents',
    'sqlserver','excel','parquet','s3','jdbc','rest'
  ));

INSERT INTO plane.schema_migrations(version) VALUES ('0010_connector_families') ON CONFLICT DO NOTHING;
