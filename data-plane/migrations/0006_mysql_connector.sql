-- V2 tranche 5: open the connector catalog to MySQL.

ALTER TABLE plane.connections DROP CONSTRAINT IF EXISTS connections_connector_check;
ALTER TABLE plane.connections
  ADD CONSTRAINT connections_connector_check
  CHECK (connector IN ('postgres','stripe','csv','hubspot','mysql'));
