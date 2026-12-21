-- Semforge tenant placement on the control plane.
ALTER TYPE "MemberRole" ADD VALUE IF NOT EXISTS 'integrator';
ALTER TYPE "MemberRole" ADD VALUE IF NOT EXISTS 'reader';

ALTER TABLE "organization" ADD COLUMN IF NOT EXISTS "tenant_id" TEXT;
ALTER TABLE "organization" ADD COLUMN IF NOT EXISTS "data_plane_id" UUID;
ALTER TABLE "organization" ADD COLUMN IF NOT EXISTS "tenant_status" TEXT NOT NULL DEFAULT 'pending';
ALTER TABLE "organization" ADD COLUMN IF NOT EXISTS "timezone" TEXT NOT NULL DEFAULT 'Europe/Paris';
ALTER TABLE "organization" ADD COLUMN IF NOT EXISTS "locale" TEXT NOT NULL DEFAULT 'fr';

CREATE UNIQUE INDEX IF NOT EXISTS "organization_tenant_id_key" ON "organization"("tenant_id");

CREATE TABLE IF NOT EXISTS "data_plane" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "slug" TEXT NOT NULL,
    "base_url" TEXT NOT NULL,
    "placement" TEXT NOT NULL DEFAULT 'atelier',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
    CONSTRAINT "data_plane_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "data_plane_slug_key" ON "data_plane"("slug");

ALTER TABLE "organization"
  DROP CONSTRAINT IF EXISTS "organization_data_plane_id_fkey";
ALTER TABLE "organization"
  ADD CONSTRAINT "organization_data_plane_id_fkey"
  FOREIGN KEY ("data_plane_id") REFERENCES "data_plane"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE IF NOT EXISTS "audit_event" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "organization_id" UUID,
    "actor_id" UUID,
    "action" TEXT NOT NULL,
    "payload" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
    CONSTRAINT "audit_event_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "audit_event_org_created_idx" ON "audit_event"("organization_id", "created_at");

CREATE TABLE IF NOT EXISTS "plane_event" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "event_id" TEXT NOT NULL,
    "organization_id" UUID,
    "tenant_id" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "payload" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
    CONSTRAINT "plane_event_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "plane_event_event_id_key" ON "plane_event"("event_id");
CREATE INDEX IF NOT EXISTS "plane_event_tenant_idx" ON "plane_event"("tenant_id");

ALTER TABLE "audit_event"
  DROP CONSTRAINT IF EXISTS "audit_event_organization_id_fkey";
ALTER TABLE "audit_event"
  ADD CONSTRAINT "audit_event_organization_id_fkey"
  FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "plane_event"
  DROP CONSTRAINT IF EXISTS "plane_event_organization_id_fkey";
ALTER TABLE "plane_event"
  ADD CONSTRAINT "plane_event_organization_id_fkey"
  FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE SET NULL ON UPDATE CASCADE;
