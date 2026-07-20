/**
 * Maps Jira workflow status names → Rocketlane / Partner Central status names.
 *
 * Source of truth: Partner Central field mapping document.
 *
 * Jira Workflow Status  →  Partner Status
 * ─────────────────────────────────────────
 * To Do                 →  To Do
 * Awaiting for Partner  →  Awaiting for Partner
 * Awaiting for Joveo    →  Awaiting for Joveo
 * Backlog               →  Deferred
 * In Progress           →  In Progress
 * Review/QA             →  In Progress
 * External Verification →  Pending Verification
 * Done                  →  Completed
 * Blocked               →  Blocked
 */

const STATUS_NAME_MAP: Record<string, string> = {
  // To Do family
  'To Do': 'To Do',
  'Open': 'To Do',
  'Selected for Development': 'To Do',

  // Awaiting states (Joveo-specific workflow)
  'Awaiting for Partner': 'Awaiting for Partner',
  'Awaiting for Joveo': 'Awaiting for Joveo',

  // Backlog → Deferred
  'Backlog': 'Deferred',

  // In Progress family
  'In Progress': 'In Progress',
  'In Development': 'In Progress',
  'In Review': 'In Progress',
  'Under Review': 'In Progress',
  'Testing': 'In Progress',
  'In Testing': 'In Progress',
  'QA': 'In Progress',
  'Review/QA': 'In Progress',

  // External Verification
  'External Verification': 'Pending Verification',

  // Done family
  'Done': 'Completed',
  'Closed': 'Completed',
  'Resolved': 'Completed',
  'Complete': 'Completed',
  "Won't Do": 'Completed',

  // Blocked
  'Blocked': 'Blocked',
  'On Hold': 'Blocked',
  'Impediment': 'Blocked',
};

/** Fallback using Jira's status category key when the exact name isn't in the map */
const CATEGORY_FALLBACK_MAP: Record<string, string> = {
  new: 'To Do',
  indeterminate: 'In Progress',
  done: 'Completed',
};

export function mapJiraStatusToRocketlane(
  statusName: string,
  statusCategoryKey: string
): string {
  return (
    STATUS_NAME_MAP[statusName] ??
    CATEGORY_FALLBACK_MAP[statusCategoryKey] ??
    'To Do'
  );
}

/**
 * Maps Jira priority names → Rocketlane priority values.
 * Rocketlane priority values should match your workspace configuration.
 */
const PRIORITY_MAP: Record<string, string> = {
  Highest: 'URGENT',
  High: 'HIGH',
  Medium: 'MEDIUM',
  Low: 'LOW',
  Lowest: 'LOW',
};

export function mapJiraPriorityToRocketlane(priority?: string): string {
  if (!priority) return 'MEDIUM';
  return PRIORITY_MAP[priority] ?? 'MEDIUM';
}
