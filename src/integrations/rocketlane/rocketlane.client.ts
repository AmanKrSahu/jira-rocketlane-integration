import axios, { AxiosInstance, AxiosError } from 'axios';
import FormData from 'form-data';
import { env } from '../../config/env';
import { logger } from '../../utils/logger';
import { withRetry } from '../../utils/retry';
import { RocketlaneApiError } from '../../utils/errors';
import {
  CreatePhasePayload,
  CreateProjectPayload,
  CreateTaskPayload,
  UpdateTaskPayload,
  RocketlanePhase,
  RocketlaneProject,
  RocketlanePaginatedResponse,
  RocketlaneTask,
} from '../../models/rocketlane.model';

/** Default due date offset from start date when none is provided (days) */
const DEFAULT_PHASE_DURATION_DAYS = 30;

function addDays(dateStr: string, days: number): string {
  const d = new Date(dateStr);
  d.setDate(d.getDate() + days);
  return d.toISOString().split('T')[0]!;
}

function today(): string {
  return new Date().toISOString().split('T')[0]!;
}

export class RocketlaneClient {
  private readonly http: AxiosInstance;
  /** Workspace-specific API for Jira integration (different base URL than the standard API) */
  private readonly workspaceHttp: AxiosInstance;

  constructor() {
    const commonHeaders = {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      'api-key': env.rocketlane.apiKey,
    };

    this.http = axios.create({
      baseURL: `${env.rocketlane.baseUrl}/api/1.0`,
      headers: commonHeaders,
    });

    // Workspace API base URL — used for Jira integration endpoints
    // e.g. https://success.api.joveo.com (discovered by inspecting "Link a Jira issue" in browser)
    this.workspaceHttp = axios.create({
      baseURL: env.rocketlane.workspaceApiUrl,
      headers: commonHeaders,
    });

    const rateLimitInterceptor = (err: AxiosError) => {
      if (err.response?.status === 429) logger.warn('Rocketlane rate limit hit');
      return Promise.reject(err);
    };

    this.http.interceptors.response.use((res) => res, rateLimitInterceptor);
    this.workspaceHttp.interceptors.response.use((res) => res, rateLimitInterceptor);
  }

  // ── Internal request wrapper ────────────────────────────────────────────

  private async request<T>(fn: () => Promise<T>, operationName: string): Promise<T> {
    try {
      return await withRetry(
        fn,
        {
          maxAttempts: env.sync.retryCount,
          delayMs: 1000,
          shouldRetry: (err: unknown) => {
            if (err instanceof AxiosError) {
              const status = err.response?.status;
              return status === 429 || (status !== undefined && status >= 500);
            }
            return false;
          },
        },
        operationName
      );
    } catch (err) {
      if (err instanceof AxiosError) {
        const body = err.response?.data;
        logger.error('Rocketlane API error', {
          operation: operationName,
          status: err.response?.status,
          body,
        });
        const message =
          (body as { message?: string })?.message ??
          JSON.stringify(body) ??
          err.message;
        throw new RocketlaneApiError(`${operationName} failed: ${message}`);
      }
      throw new RocketlaneApiError(`${operationName} failed: ${String(err)}`);
    }
  }

  // ── Project ─────────────────────────────────────────────────────────────

  async createProject(payload: CreateProjectPayload): Promise<RocketlaneProject> {
    return this.request(async () => {
      logger.info('Creating Rocketlane project', { name: payload.name });

      const startDate = payload.startDate ?? today();
      const body: Record<string, unknown> = {
        projectName: payload.name,
        startDate,
        owner: { emailId: env.rocketlane.defaultOwnerEmail },
        customer: { companyName: payload.partnerName },
        autoCreateCompany: true,
        ...(payload.description && { description: payload.description }),
      };

      logger.debug('createProject payload', { body });
      const res = await this.http.post('/projects', body);

      // Log the raw response so we can confirm the exact structure
      logger.debug('createProject raw response', { data: res.data });

      // Rocketlane create endpoints may return { data: {...} } or the object directly
      const project: RocketlaneProject = res.data?.data ?? res.data;

      if (!project?.projectId) {
        logger.error('createProject unexpected response shape', { data: res.data });
        throw new Error(`createProject returned no projectId. Full response: ${JSON.stringify(res.data)}`);
      }

      return project;
    }, 'createProject');
  }

  async getProjectByName(name: string): Promise<RocketlaneProject | null> {
    return this.request(async () => {
      let nextPageToken: string | undefined;

      do {
        const params: Record<string, string> = { pageSize: '100' };
        if (nextPageToken) params['pageToken'] = nextPageToken;

        const res = await this.http.get<RocketlanePaginatedResponse<RocketlaneProject>>(
          '/projects',
          { params }
        );

        const match = res.data.data.find((p) => p.projectName === name);
        if (match) return match;

        nextPageToken = res.data.pagination?.hasMore
          ? res.data.pagination.nextPageToken
          : undefined;
      } while (nextPageToken);

      return null;
    }, `getProjectByName(${name})`);
  }

  // ── Phase ───────────────────────────────────────────────────────────────

  /**
   * Creates a phase under a project.
   * Endpoint: POST /api/1.0/phases
   * Required: phaseName, project.projectId, startDate, dueDate
   */
  async createPhase(payload: CreatePhasePayload): Promise<RocketlanePhase> {
    return this.request(async () => {
      const startDate = payload.startDate ?? today();
      const dueDate = payload.dueDate ?? addDays(startDate, DEFAULT_PHASE_DURATION_DAYS);

      const body = {
        phaseName: payload.phaseName,
        project: { projectId: payload.projectId },
        startDate,
        dueDate,
      };

      logger.info('Creating Rocketlane phase', { phaseName: payload.phaseName, projectId: payload.projectId });
      logger.debug('createPhase payload', { body });

      const res = await this.http.post('/phases', body);
      logger.debug('createPhase raw response', { data: res.data });

      const phase: RocketlanePhase = res.data?.data ?? res.data;
      if (!phase?.phaseId) {
        throw new Error(`createPhase returned no phaseId. Full response: ${JSON.stringify(res.data)}`);
      }
      return phase;
    }, 'createPhase');
  }

  /**
   * Finds a phase by name within a project.
   * Endpoint: GET /api/1.0/phases?projectId={id}&phaseName.eq={name}
   */
  async getPhaseByName(projectId: number, phaseName: string): Promise<RocketlanePhase | null> {
    return this.request(async () => {
      const res = await this.http.get<RocketlanePaginatedResponse<RocketlanePhase>>('/phases', {
        params: { projectId, 'phaseName.eq': phaseName },
      });
      return res.data.data[0] ?? null;
    }, `getPhaseByName(${projectId}, ${phaseName})`);
  }

  // ── Task ────────────────────────────────────────────────────────────────

  /**
   * Creates a task under a project+phase.
   * Endpoint: POST /api/1.0/tasks
   * Required: taskName, project.projectId
   */
  async createTask(payload: CreateTaskPayload): Promise<RocketlaneTask> {
    return this.request(async () => {
      const body: Record<string, unknown> = {
        taskName: payload.taskName,
        project: { projectId: payload.projectId },
        phase: { phaseId: payload.phaseId },
        ...(payload.taskDescription && { taskDescription: payload.taskDescription }),
        ...(payload.startDate && { startDate: payload.startDate }),
        ...(payload.dueDate && { dueDate: payload.dueDate }),
        // externalReferenceId = Jira issue key (e.g. PROJ-3244)
        // This is the only documented Rocketlane field for external system linking.
        // jiraIssueUrl is NOT a public API field — Rocketlane's native Jira sync
        // is OAuth-based and must be configured by a workspace admin in Settings → Integrations.
        ...(payload.jiraIssueKey && { externalReferenceId: payload.jiraIssueKey }),
      };

      logger.info('Creating Rocketlane task', { taskName: payload.taskName, phaseId: payload.phaseId });
      logger.debug('createTask payload', { body });

      const res = await this.http.post('/tasks', body);
      logger.debug('createTask raw response', { data: res.data });

      const task: RocketlaneTask = res.data?.data ?? res.data;
      if (!task?.taskId) {
        throw new Error(`createTask returned no taskId. Full response: ${JSON.stringify(res.data)}`);
      }
      return task;
    }, 'createTask');
  }

  /**
   * Finds a task by name within a project+phase.
   * Endpoint: GET /api/1.0/tasks?projectId.eq={id}&phaseId.eq={phaseId}&taskName.eq={name}
   */
  async getTaskByName(
    projectId: number,
    phaseId: number,
    taskName: string
  ): Promise<RocketlaneTask | null> {
    return this.request(async () => {
      const res = await this.http.get<RocketlanePaginatedResponse<RocketlaneTask>>('/tasks', {
        params: {
          'projectId.eq': projectId,
          'phaseId.eq': phaseId,
          'taskName.eq': taskName,
        },
      });
      return res.data.data[0] ?? null;
    }, `getTaskByName(${projectId}, ${phaseId}, ${taskName})`);
  }

  async updateTask(
    taskId: number,
    payload: UpdateTaskPayload
  ): Promise<RocketlaneTask> {
    return this.request(async () => {
      logger.info('Updating Rocketlane task', { taskId, ...payload });
      const body: Record<string, unknown> = {
        ...(payload.taskName && { taskName: payload.taskName }),
        ...(payload.taskDescription !== undefined && { taskDescription: payload.taskDescription }),
        ...(payload.startDate && { startDate: payload.startDate }),
        ...(payload.dueDate && { dueDate: payload.dueDate }),
      };
      const res = await this.http.put<{ data: RocketlaneTask }>(`/tasks/${taskId}`, body);
      return res.data.data;
    }, `updateTask(${taskId})`);
  }

  /**
   * Links a Jira issue to a Rocketlane task via the workspace integration API.
   *
   * Discovered by inspecting the "Link a Jira issue" action in the Rocketlane UI:
   *   POST {workspaceApiUrl}/api/v1/integrations/jira/{integrationId}/api/issue/resource-mapping
   *   Body: { taskId, issueUrl }
   *
   * 409 Conflict = already linked — treated as success (idempotent).
   */
  async linkJiraIssue(taskId: number, jiraIssueKey: string): Promise<void> {
    const integrationId = env.rocketlane.jiraIntegrationId;
    const jiraBaseUrl = env.jira.baseUrl.replace(/\/$/, '');
    const issueUrl = `${jiraBaseUrl}/browse/${jiraIssueKey}`;

    return this.request(async () => {
      logger.info('Linking Jira issue to Rocketlane task', { taskId, jiraIssueKey, issueUrl });
      try {
        await this.workspaceHttp.post(
          `/api/v1/integrations/jira/${integrationId}/api/issue/resource-mapping`,
          { taskId, issueUrl }
        );
        logger.info('Jira issue linked successfully', { taskId, jiraIssueKey });
      } catch (err) {
        if (err instanceof AxiosError && err.response?.status === 409) {
          // Already linked — this is fine, treat as success
          logger.debug('Jira issue already linked (409)', { taskId, jiraIssueKey });
          return;
        }
        throw err;
      }
    }, `linkJiraIssue(${taskId}, ${jiraIssueKey})`);
  }

  async uploadTaskFile(
    taskId: number,
    fileBuffer: Buffer,
    filename: string,
    mimeType: string
  ): Promise<void> {
    return this.request(async () => {
      logger.info('Uploading attachment to Rocketlane task', { taskId, filename });
      const form = new FormData();
      form.append('file', fileBuffer, { filename, contentType: mimeType });
      await this.http.post(`/tasks/${taskId}/files`, form, {
        headers: form.getHeaders(),
      });
    }, `uploadTaskFile(${taskId}, ${filename})`);
  }
}
