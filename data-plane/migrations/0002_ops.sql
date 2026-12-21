ALTER TABLE plane.schedules DROP CONSTRAINT IF EXISTS schedules_cadence_check;
ALTER TABLE plane.schedules
  ADD CONSTRAINT schedules_cadence_check CHECK (cadence IN ('manual','daily','hourly','weekly'));

INSERT INTO plane.schema_migrations(version) VALUES ('0002_ops') ON CONFLICT DO NOTHING;
