-- V2 tranche 8: documentary connector and tenant RAG index.

ALTER TABLE plane.connections DROP CONSTRAINT IF EXISTS connections_connector_check;
ALTER TABLE plane.connections
  ADD CONSTRAINT connections_connector_check
  CHECK (connector IN ('postgres','stripe','csv','hubspot','mysql','documents'));

CREATE TABLE IF NOT EXISTS plane.document_chunks (
  chunk_id uuid PRIMARY KEY,
  tenant_id text NOT NULL REFERENCES plane.tenants,
  connection_id uuid NOT NULL,
  extract_id uuid,
  source text NOT NULL,
  locator text NOT NULL,
  body text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS document_chunks_tenant_idx
  ON plane.document_chunks (tenant_id, created_at DESC);

GRANT SELECT, INSERT, UPDATE, DELETE ON plane.document_chunks TO plane_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON plane.document_chunks TO plane_api, plane_worker;

INSERT INTO plane.schema_migrations(version) VALUES ('0008_documents_rag') ON CONFLICT DO NOTHING;
