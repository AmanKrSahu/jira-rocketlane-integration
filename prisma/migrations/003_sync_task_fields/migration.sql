-- Add Jira field columns to sync_tasks for reconciliation tracking
ALTER TABLE "sync_tasks"
  ADD COLUMN "jira_status"         TEXT NOT NULL DEFAULT '',
  ADD COLUMN "jira_assignee_email" TEXT,
  ADD COLUMN "jira_priority"       TEXT,
  ADD COLUMN "jira_due_date"       TEXT;
