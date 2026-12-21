CREATE TABLE "notification" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "created_by_id" UUID,
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'info',
    "action_url" TEXT,
    "read_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notification_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "notification_user_created_at_idx"
ON "notification"("user_id", "created_at" DESC);

CREATE INDEX "notification_user_read_at_idx"
ON "notification"("user_id", "read_at");

CREATE INDEX "notification_created_by_id_idx"
ON "notification"("created_by_id");

ALTER TABLE "notification"
ADD CONSTRAINT "notification_user_id_fkey"
FOREIGN KEY ("user_id") REFERENCES "user"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "notification"
ADD CONSTRAINT "notification_created_by_id_fkey"
FOREIGN KEY ("created_by_id") REFERENCES "user"("id")
ON DELETE SET NULL ON UPDATE CASCADE;
