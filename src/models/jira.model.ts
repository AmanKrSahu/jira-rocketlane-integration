// ── Raw Jira REST API shapes ─────────────────────────────────────────────────

/**
 * In this project's hierarchy, a "Release" is a Jira issue of type Release
 * (child of an Initiative issue), NOT a Jira Fix Version.
 * This type alias makes the intent explicit in the sync service.
 */
export type JiraReleaseIssue = JiraIssue;

export interface JiraAdfContent {
  type: string;
  text?: string;
  content?: JiraAdfContent[];
  attrs?: Record<string, unknown>;
}

export interface JiraAdfDocument {
  type: 'doc';
  version: number;
  content: JiraAdfContent[];
}

export interface JiraUser {
  displayName: string;
  emailAddress: string;
  accountId: string;
}

export interface JiraComment {
  id: string;
  author: JiraUser;
  body: JiraAdfDocument;
  created: string;
  updated: string;
}

export interface JiraAttachment {
  id: string;
  filename: string;
  mimeType: string;
  size: number;
  content: string; // download URL
  created: string;
}

export interface JiraIssue {
  id: string;
  key: string;
  fields: {
    summary: string;
    description?: JiraAdfDocument | null;
    issuetype: {
      name: string;
      subtask: boolean;
    };
    status: {
      name: string;
      statusCategory: {
        key: string; // 'new' | 'indeterminate' | 'done'
      };
    };
    assignee?: JiraUser;
    reporter?: JiraUser;
    // Reviewer is a custom field — actual field ID to be confirmed in Jira project settings
    customfield_reviewer?: JiraUser | null;
    priority?: {
      name: string; // 'Highest' | 'High' | 'Medium' | 'Low' | 'Lowest'
    };
    startdate?: string | null;       // ISO date "YYYY-MM-DD" (some projects use customfield)
    customfield_startdate?: string | null; // fallback custom field for start date
    duedate?: string | null;
    labels?: string[];
    attachment?: JiraAttachment[];
    comment?: {
      comments: JiraComment[];
      total: number;
    };
    parent?: {
      id: string;
      key: string;
      fields: {
        summary: string;
        issuetype: { name: string };
      };
    };
    fixVersions?: Array<{ id: string; name: string }>;
    customfield_10014?: string;     // Epic Link (classic projects)
    customfield_10008?: string;     // Epic Link (next-gen projects)
  };
}

export interface JiraPaginatedResponse<T> {
  startAt: number;
  maxResults: number;
  total: number;
  issues: T[];
}

// ── Domain models (post-mapping) ─────────────────────────────────────────────

export interface JiraEpic {
  id: string;
  key: string;
  name: string;
  tasks: JiraTask[];
}

export interface JiraTask {
  id: string;
  key: string;
  name: string;
  description: string;
  issueType: string;
  status: string;
  statusCategory: string;
  assigneeEmail?: string;
  assigneeName?: string;
  reviewerEmail?: string;
  reviewerName?: string;
  priority?: string;
  startDate?: string;
  dueDate?: string;
  labels: string[];
  attachments: JiraAttachment[];
  jiraUrl: string;            // full browser URL for Rocketlane native linking
  jiraIssueKey: string;       // raw key e.g. PROJ-200 for Jira ID custom field
}
