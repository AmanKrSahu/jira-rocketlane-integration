-- CreateEnum
CREATE TYPE "SyncStatus" AS ENUM ('PENDING', 'IN_PROGRESS', 'COMPLETED', 'FAILED');

-- CreateTable
CREATE TABLE "sync_projects" (
    "id" TEXT NOT NULL,
    "jira_release_key" TEXT NOT NULL,
    "jira_release_name" TEXT NOT NULL,
    "rocketlane_project_id" TEXT NOT NULL,
    "status" "SyncStatus" NOT NULL DEFAULT 'PENDING',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "sync_projects_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sync_phases" (
    "id" TEXT NOT NULL,
    "jira_epic_key" TEXT NOT NULL,
    "jira_epic_name" TEXT NOT NULL,
    "rocketlane_phase_id" TEXT NOT NULL,
    "project_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "sync_phases_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sync_tasks" (
    "id" TEXT NOT NULL,
    "jira_task_key" TEXT NOT NULL,
    "jira_task_name" TEXT NOT NULL,
    "rocketlane_task_id" TEXT NOT NULL,
    "phase_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "sync_tasks_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "sync_projects_jira_release_key_key" ON "sync_projects"("jira_release_key");

-- CreateIndex
CREATE UNIQUE INDEX "sync_phases_jira_epic_key_project_id_key" ON "sync_phases"("jira_epic_key", "project_id");

-- CreateIndex
CREATE UNIQUE INDEX "sync_tasks_jira_task_key_key" ON "sync_tasks"("jira_task_key");

-- AddForeignKey
ALTER TABLE "sync_phases" ADD CONSTRAINT "sync_phases_project_id_fkey"
    FOREIGN KEY ("project_id") REFERENCES "sync_projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sync_tasks" ADD CONSTRAINT "sync_tasks_phase_id_fkey"
    FOREIGN KEY ("phase_id") REFERENCES "sync_phases"("id") ON DELETE CASCADE ON UPDATE CASCADE;
