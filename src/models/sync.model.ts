export enum SyncStatus {
  PENDING = 'PENDING',
  IN_PROGRESS = 'IN_PROGRESS',
  COMPLETED = 'COMPLETED',
  FAILED = 'FAILED',
}

export interface SyncProjectRecord {
  id: string;
  jiraReleaseKey: string;
  jiraReleaseName: string;
  rocketlaneProjectId: string;
  status: SyncStatus;
  createdAt: Date;
  updatedAt: Date;
}

export interface SyncPhaseRecord {
  id: string;
  jiraEpicKey: string;
  jiraEpicName: string;
  rocketlanePhaseId: string;
  projectId: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface SyncTaskRecord {
  id: string;
  jiraTaskKey: string;
  jiraTaskName: string;
  rocketlaneTaskId: string;
  phaseId: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface SyncResult {
  success: boolean;
  projectCreated: boolean;
  phasesCreated: number;
  tasksCreated: number;
  phasesUpdated?: number;
  tasksUpdated?: number;
  errors?: string[];
}
