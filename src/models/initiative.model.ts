export interface TrackedInitiativeRecord {
  id: string;
  jiraInitiativeKey: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface TrackedInitiativeWithProjects extends TrackedInitiativeRecord {
  syncProjects: Array<{
    jiraReleaseKey: string;
    jiraReleaseName: string;
    rocketlaneProjectId: string;
    status: string;
  }>;
}
