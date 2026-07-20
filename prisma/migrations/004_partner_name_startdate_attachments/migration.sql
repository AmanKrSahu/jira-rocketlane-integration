-- Add partnerName to tracked_initiatives
ALTER TABLE "tracked_initiatives"
  ADD COLUMN "partner_name" TEXT NOT NULL DEFAULT '';

-- Add startDate tracking to sync_tasks
ALTER TABLE "sync_tasks"
  ADD COLUMN "jira_start_date" TEXT;

-- Create sync_attachments table
CREATE TABLE "sync_attachments" (
    "id"                 TEXT NOT NULL,
    "jira_attachment_id" TEXT NOT NULL,
    "filename"           TEXT NOT NULL,
    "task_id"            TEXT NOT NULL,
    "created_at"         TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sync_attachments_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "sync_attachments_jira_attachment_id_key"
    ON "sync_attachments"("jira_attachment_id");

ALTER TABLE "sync_attachments"
    ADD CONSTRAINT "sync_attachments_task_id_fkey"
    FOREIGN KEY ("task_id") REFERENCES "sync_tasks"("id") ON DELETE CASCADE ON UPDATE CASCADE;
