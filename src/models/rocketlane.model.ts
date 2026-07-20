export interface RocketlaneProject {
  projectId: number;
  projectName: string;
  description?: string;
  status?: { value: number; label: string };
}

export interface RocketlanePhase {
  phaseId: number;
  phaseName: string;
  project: { projectId: number; projectName?: string };
  startDate?: string;
  dueDate?: string;
  status?: { value: number; label: string };
}

export interface RocketlaneTask {
  taskId: number;
  taskName: string;
  taskDescription?: string;
  phase?: { phaseId: number; phaseName?: string };
  project: { projectId: number; projectName?: string };
  status?: { value: number; label: string };
  startDate?: string;
  dueDate?: string;
}

export interface RocketlanePaginatedResponse<T> {
  data: T[];
  pagination?: {
    pageSize: number;
    hasMore: boolean;
    totalRecordCount: number;
    nextPage?: string;
    nextPageToken?: string;
  };
}

export interface CreateProjectPayload {
  name: string;
  partnerName: string;
  startDate?: string;
  description?: string;
}

export interface CreatePhasePayload {
  phaseName: string;
  projectId: number;   // Rocketlane integer project ID
  startDate?: string;  // defaults to today
  dueDate?: string;    // defaults to today + 30 days
}

export interface CreateTaskPayload {
  taskName: string;
  projectId: number;   // Rocketlane integer project ID
  phaseId: number;     // Rocketlane integer phase ID
  taskDescription?: string;
  startDate?: string;
  dueDate?: string;
  assigneeEmail?: string;
  priority?: string;
  // Stored as externalReferenceId in Rocketlane (e.g. "PROJ-3244")
  // Native Jira sync requires OAuth integration configured in Rocketlane workspace settings
  jiraIssueKey?: string;
}

export interface UpdateTaskPayload {
  taskName?: string;
  taskDescription?: string;
  startDate?: string;
  dueDate?: string;
  assigneeEmail?: string;
  priority?: string;
}
