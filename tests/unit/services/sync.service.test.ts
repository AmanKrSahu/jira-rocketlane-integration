import { SyncService } from '../../../src/services/sync.service';
import { JiraClient } from '../../../src/integrations/jira/jira.client';
import { RocketlaneClient } from '../../../src/integrations/rocketlane/rocketlane.client';
import { SyncProjectRepository } from '../../../src/repositories/sync-project.repository';
import { SyncPhaseRepository } from '../../../src/repositories/sync-phase.repository';
import { SyncTaskRepository } from '../../../src/repositories/sync-task.repository';
import { SyncAttachmentRepository } from '../../../src/repositories/sync-attachment.repository';
import { TrackedInitiativeRepository } from '../../../src/repositories/tracked-initiative.repository';
import {
  JiraReleaseNotFoundError,
  JiraProjectMismatchError,
  InitiativeNotTrackedError,
} from '../../../src/utils/errors';
import { SyncStatus } from '@prisma/client';

jest.mock('../../../src/integrations/jira/jira.client');
jest.mock('../../../src/integrations/rocketlane/rocketlane.client');
jest.mock('../../../src/repositories/sync-project.repository');
jest.mock('../../../src/repositories/sync-phase.repository');
jest.mock('../../../src/repositories/sync-task.repository');
jest.mock('../../../src/repositories/sync-attachment.repository');
jest.mock('../../../src/repositories/tracked-initiative.repository');
jest.mock('../../../src/config/env', () => ({
  env: {
    jira: {
      baseUrl: 'https://test.atlassian.net',
      email: 'test@test.com',
      apiToken: 'token',
      projectKey: 'PROJ',
      projectName: 'Jira Project Name',
    },
    sync: { issueTypes: ['Task', 'Story', 'Sub-task'], batchSize: 50, retryCount: 1 },
  },
}));
jest.mock('../../../src/utils/logger', () => ({
  logger: { debug: jest.fn(), info: jest.fn(), warn: jest.fn(), error: jest.fn() },
}));

const MockJira = JiraClient as jest.MockedClass<typeof JiraClient>;
const MockRL = RocketlaneClient as jest.MockedClass<typeof RocketlaneClient>;
const MockProjectRepo = SyncProjectRepository as jest.MockedClass<typeof SyncProjectRepository>;
const MockPhaseRepo = SyncPhaseRepository as jest.MockedClass<typeof SyncPhaseRepository>;
const MockTaskRepo = SyncTaskRepository as jest.MockedClass<typeof SyncTaskRepository>;
const MockAttachmentRepo = SyncAttachmentRepository as jest.MockedClass<typeof SyncAttachmentRepository>;
const MockInitiativeRepo = TrackedInitiativeRepository as jest.MockedClass<typeof TrackedInitiativeRepository>;

// ── Shared fixtures ──────────────────────────────────────────────────────────

const INITIATIVE = {
  id: 'init-1', jiraInitiativeKey: 'PROJ-10', partnerName: 'Test Partner',
  createdAt: new Date(), updatedAt: new Date(),
};

const JIRA_VERSION = {
  id: 'v1',
  key: 'PROJ-3222',
  fields: {
    summary: 'Client Test',
    issuetype: { name: 'Release', subtask: false },
    status: { name: 'To Do', statusCategory: { key: 'new' } },
  },
};

const JIRA_EPIC_ISSUE = {
  id: 'e1', key: 'PROJ-100',
  fields: {
    summary: 'Scoping',
    description: null,
    issuetype: { name: 'Epic', subtask: false },
    status: { name: 'In Progress', statusCategory: { key: 'indeterminate' } },
    labels: [],
  },
};

const JIRA_TASK_ISSUE = {
  id: 't1', key: 'PROJ-200',
  fields: {
    summary: 'Get credentials',
    description: null,
    issuetype: { name: 'Task', subtask: false },
    status: { name: 'To Do', statusCategory: { key: 'new' } },
    priority: { name: 'Medium' },
    labels: [],
    assignee: undefined,
    duedate: undefined,
  },
};

const DB_PROJECT = {
  id: 'db-proj-1', jiraReleaseKey: 'PROJ-3222', jiraReleaseName: 'Client Test',
  rocketlaneProjectId: '1', status: SyncStatus.PENDING,
  initiativeId: 'init-1', createdAt: new Date(), updatedAt: new Date(),
};

const DB_PHASE = {
  id: 'db-phase-1', jiraEpicKey: 'PROJ-100', jiraEpicName: 'Scoping',
  rocketlanePhaseId: '10', projectId: 'db-proj-1',
  createdAt: new Date(), updatedAt: new Date(),
};

const DB_TASK = {
  id: 'db-task-1', jiraTaskKey: 'PROJ-200', jiraTaskName: 'Get credentials',
  jiraStatus: 'To Do', jiraAssigneeEmail: null, jiraPriority: 'Medium',
  jiraStartDate: null, jiaDueDate: null,
  rocketlaneTaskId: '100', phaseId: 'db-phase-1',
  createdAt: new Date(), updatedAt: new Date(),
};

// ── Helpers ──────────────────────────────────────────────────────────────────

function buildService() {
  return new SyncService(
    new MockJira() as jest.Mocked<JiraClient>,
    new MockRL() as jest.Mocked<RocketlaneClient>,
    new MockProjectRepo() as jest.Mocked<SyncProjectRepository>,
    new MockPhaseRepo() as jest.Mocked<SyncPhaseRepository>,
    new MockTaskRepo() as jest.Mocked<SyncTaskRepository>,
    new MockAttachmentRepo() as jest.Mocked<SyncAttachmentRepository>,
    new MockInitiativeRepo() as jest.Mocked<TrackedInitiativeRepository>
  );
}

// ── Tests ────────────────────────────────────────────────────────────────────

describe('SyncService', () => {
  let service: SyncService;
  let jira: jest.Mocked<JiraClient>;
  let rl: jest.Mocked<RocketlaneClient>;
  let projectRepo: jest.Mocked<SyncProjectRepository>;
  let phaseRepo: jest.Mocked<SyncPhaseRepository>;
  let taskRepo: jest.Mocked<SyncTaskRepository>;
  let initiativeRepo: jest.Mocked<TrackedInitiativeRepository>;

  beforeEach(() => {
    jest.clearAllMocks();
    service = buildService();
    jira = (service as any).jiraClient;
    rl = (service as any).rocketlaneClient;
    projectRepo = (service as any).projectRepo;
    phaseRepo = (service as any).phaseRepo;
    taskRepo = (service as any).taskRepo;
    initiativeRepo = (service as any).initiativeRepo;
  });

  describe('syncRelease', () => {
    it('throws JiraProjectMismatchError for non-PROJ release keys', async () => {
      await expect(service.syncRelease('OTHER-123', 'PROJ-10')).rejects.toThrow(
        JiraProjectMismatchError
      );
    });

    it('throws InitiativeNotTrackedError when initiative not in DB', async () => {
      initiativeRepo.findByKey.mockResolvedValue(null);
      await expect(service.syncRelease('PROJ-3222', 'PROJ-99')).rejects.toThrow(
        InitiativeNotTrackedError
      );
    });

    it('throws JiraReleaseNotFoundError when Jira version is missing', async () => {
      initiativeRepo.findByKey.mockResolvedValue(INITIATIVE);
      jira.getRelease.mockResolvedValue(null);
      await expect(service.syncRelease('PROJ-3222', 'PROJ-10')).rejects.toThrow(
        JiraReleaseNotFoundError
      );
    });

    it('creates project, phases, and tasks on first sync with all fields mapped', async () => {
      initiativeRepo.findByKey.mockResolvedValue(INITIATIVE);
      jira.getRelease.mockResolvedValue(JIRA_VERSION);
      jira.getEpicsByRelease.mockResolvedValue([JIRA_EPIC_ISSUE] as any);
      jira.getTasksByEpic.mockResolvedValue([JIRA_TASK_ISSUE] as any);

      projectRepo.findByReleaseKey.mockResolvedValue(null);
      rl.getProjectByName.mockResolvedValue(null);
      rl.createProject.mockResolvedValue({ projectId: 1, projectName: 'PROJ-3222 - Client Test' });
      projectRepo.upsert.mockResolvedValue({ record: DB_PROJECT, created: true });
      projectRepo.updateStatus.mockResolvedValue({} as any);

      phaseRepo.findByEpicKeyAndProject.mockResolvedValue(null);
      rl.getPhaseByName.mockResolvedValue(null);
      rl.createPhase.mockResolvedValue({ phaseId: 10, phaseName: 'Scoping', project: { projectId: 1 } });
      phaseRepo.create.mockResolvedValue({} as any);

      taskRepo.findByTaskKey.mockResolvedValue(null);
      rl.getTaskByName.mockResolvedValue(null);
      rl.createTask.mockResolvedValue({
        taskId: 100, taskName: 'Get credentials', project: { projectId: 1 }
      });
      taskRepo.create.mockResolvedValue({} as any);

      const result = await service.syncRelease('PROJ-3222', 'PROJ-10');

      expect(result.success).toBe(true);
      expect(result.projectCreated).toBe(true);
      expect(result.phasesCreated).toBe(1);
      expect(result.tasksCreated).toBe(1);

      // Jira URL should be passed to Rocketlane for real-time sync linking
      expect(rl.createTask).toHaveBeenCalledWith({
        taskName: 'Get credentials',
        projectId: 1,
        phaseId: 10,
        taskDescription: '',
        startDate: undefined,
        dueDate: undefined,
        jiraIssueKey: 'PROJ-200',
      });
    });

    it('skips already-synced entities (idempotency) and does not call Rocketlane create APIs', async () => {
      initiativeRepo.findByKey.mockResolvedValue(INITIATIVE);
      jira.getRelease.mockResolvedValue(JIRA_VERSION);
      jira.getEpicsByRelease.mockResolvedValue([JIRA_EPIC_ISSUE] as any);
      jira.getTasksByEpic.mockResolvedValue([JIRA_TASK_ISSUE] as any);

      projectRepo.findByReleaseKey.mockResolvedValue({ ...DB_PROJECT, status: SyncStatus.COMPLETED });
      projectRepo.updateStatus.mockResolvedValue({} as any);
      phaseRepo.findByEpicKeyAndProject.mockResolvedValue(DB_PHASE);
      taskRepo.findByTaskKey.mockResolvedValue(DB_TASK);

      const result = await service.syncRelease('PROJ-3222', 'PROJ-10');

      expect(result.success).toBe(true);
      expect(result.projectCreated).toBe(false);
      expect(result.phasesCreated).toBe(0);
      expect(result.tasksCreated).toBe(0);
      expect(rl.createProject).not.toHaveBeenCalled();
      expect(rl.createPhase).not.toHaveBeenCalled();
      expect(rl.createTask).not.toHaveBeenCalled();
    });
  });
});
