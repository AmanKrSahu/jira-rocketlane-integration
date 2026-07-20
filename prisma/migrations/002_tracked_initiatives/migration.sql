-- CreateTable: tracked_initiatives
CREATE TABLE "tracked_initiatives" (
    "id" TEXT NOT NULL,
    "jira_initiative_key" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "tracked_initiatives_pkey" PRIMARY KEY ("id")
);

-- Unique index on initiative key
CREATE UNIQUE INDEX "tracked_initiatives_jira_initiative_key_key"
    ON "tracked_initiatives"("jira_initiative_key");

-- Add initiative_id to sync_projects
ALTER TABLE "sync_projects"
    ADD COLUMN "initiative_id" TEXT;

-- Back-fill existing rows: create a placeholder initiative for orphaned projects
-- (only relevant when migrating an existing database; new installs start clean)
INSERT INTO "tracked_initiatives" ("id", "jira_initiative_key", "updated_at")
SELECT gen_random_uuid(), 'UNKNOWN', NOW()
WHERE EXISTS (SELECT 1 FROM "sync_projects" WHERE "initiative_id" IS NULL)
ON CONFLICT DO NOTHING;

UPDATE "sync_projects" sp
SET "initiative_id" = (SELECT id FROM "tracked_initiatives" WHERE jira_initiative_key = 'UNKNOWN')
WHERE sp."initiative_id" IS NULL;

-- Now enforce NOT NULL
ALTER TABLE "sync_projects"
    ALTER COLUMN "initiative_id" SET NOT NULL;

-- Foreign key
ALTER TABLE "sync_projects"
    ADD CONSTRAINT "sync_projects_initiative_id_fkey"
    FOREIGN KEY ("initiative_id") REFERENCES "tracked_initiatives"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;
