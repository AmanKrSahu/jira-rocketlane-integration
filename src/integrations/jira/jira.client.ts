import axios, { AxiosInstance, AxiosError } from 'axios';
import { env } from '../../config/env';
import { logger } from '../../utils/logger';
import { withRetry } from '../../utils/retry';
import { JiraIssue } from '../../models/jira.model';

/**
 * All fields fetched from Jira on every issue query.
 * NOTE: `startdate` / `customfield_startdate` — confirm the actual field ID
 *       in your Jira project's field configuration screen.
 */
const ISSUE_FIELDS = [
  'summary',
  'description',
  'issuetype',
  'status',
  'assignee',
  'reporter',
  'customfield_reviewer',   // Reviewer — confirm custom field ID in Jira project settings
  'priority',
  'startdate',
  'customfield_startdate',  // Fallback if startdate is stored as a custom field
  'duedate',
  'labels',
  'attachment',
  'comment',
  'parent',
  'fixVersions',
  'customfield_10014',      // Epic Link (classic projects)
  'customfield_10008',      // Epic Link (next-gen projects)
];

export class JiraClient {
  private readonly http: AxiosInstance;

  constructor() {
    this.http = axios.create({
      baseURL: `${env.jira.baseUrl}/rest/api/3`,
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      auth: {
        username: env.jira.email,
        password: env.jira.apiToken,
      },
    });

    this.http.interceptors.response.use(
      (res) => res,
      (err: AxiosError) => {
        if (err.response?.status === 429) {
          logger.warn('Jira rate limit hit', {
            retryAfter: err.response.headers['retry-after'],
          });
        }
        return Promise.reject(err);
      }
    );
  }

  // ── Internal request wrapper ────────────────────────────────────────────

  private async request<T>(fn: () => Promise<T>, operationName: string): Promise<T> {
    return withRetry(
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
  }

  // ── Public methods ──────────────────────────────────────────────────────

  /**
   * Fetches a Release-type Jira issue directly by its issue key.
   *
   * In this project's hierarchy, a "Release" is a Jira issue (not a Fix Version).
   * e.g. PROJ-3223 is a Release issue that is a child of an Initiative issue.
   */
  async getRelease(releaseKey: string): Promise<JiraIssue | null> {
    return this.request(async () => {
      logger.debug('Fetching Jira release issue', { releaseKey });
      try {
        const res = await this.http.get<JiraIssue>(`/issue/${releaseKey}`, {
          params: { fields: 'summary,issuetype,status,parent' },
        });
        logger.info('Found Jira release', {
          key: res.data.key,
          summary: res.data.fields.summary,
        });
        return res.data;
      } catch (err) {
        if (err instanceof AxiosError && err.response?.status === 404) {
          logger.warn('Release issue not found', { releaseKey });
          return null;
        }
        throw err;
      }
    }, `getRelease(${releaseKey})`);
  }

  /**
   * Fetches all Epic-type issues that are direct children of the Release issue.
   */
  async getEpicsByRelease(releaseKey: string): Promise<JiraIssue[]> {
    const jql = `parent = "${releaseKey}" AND issuetype = Epic ORDER BY created ASC`;
    return this.fetchAllIssues(jql, 'getEpicsByRelease');
  }

  /**
   * Fetches all task-level issues under a given Epic.
   *
   * Strategy:
   * - Use only `parent = EPICKEY` — "Epic Link" is deprecated in Jira Cloud
   *   and silently breaks OR conditions in modern JQL.
   * - Exclude hierarchy-level types (Initiative, Release, Epic) rather than
   *   including an explicit allow-list. This captures any custom issue type
   *   (Task, Story, Milestone, etc.) without needing to name them all.
   */
  async getTasksByEpic(epicKey: string): Promise<JiraIssue[]> {
    const jql = `parent = "${epicKey}" AND issuetype not in ("Initiative","Release","Epic") ORDER BY created ASC`;
    return this.fetchAllIssues(jql, `getTasksByEpic(${epicKey})`);
  }

  /**
   * Fetches the full details of a single issue.
   */
  async getIssueDetails(issueKey: string): Promise<JiraIssue> {
    return this.request(async () => {
      const res = await this.http.get<JiraIssue>(`/issue/${issueKey}`, {
        params: { fields: ISSUE_FIELDS.join(',') },
      });
      return res.data;
    }, `getIssueDetails(${issueKey})`);
  }

  /**
   * Downloads an attachment binary from Jira.
   * The contentUrl comes from the attachment object on the issue.
   */
  async downloadAttachment(contentUrl: string): Promise<Buffer> {
    return this.request(async () => {
      logger.debug('Downloading Jira attachment', { contentUrl });
      const res = await this.http.get<ArrayBuffer>(contentUrl, {
        responseType: 'arraybuffer',
        baseURL: undefined, // attachment URLs are absolute — ignore the base URL
      });
      return Buffer.from(res.data);
    }, `downloadAttachment(${contentUrl})`);
  }

  // ── Private helpers ─────────────────────────────────────────────────────

  private async fetchAllIssues(jql: string, operationName: string): Promise<JiraIssue[]> {
    const allIssues: JiraIssue[] = [];
    const maxResults = env.sync.batchSize;
    let nextPageToken: string | undefined;

    /**
     * Jira Cloud deprecated POST /rest/api/3/search (returns 410 Gone).
     * The replacement is POST /rest/api/3/search/jql which uses cursor-based
     * pagination via nextPageToken instead of offset-based startAt.
     */
    do {
      const body: Record<string, unknown> = {
        jql,
        maxResults,
        fields: ISSUE_FIELDS,
        ...(nextPageToken && { nextPageToken }),
      };

      const batch = await this.request(async () => {
        logger.debug('Fetching Jira issues', { jql, nextPageToken, maxResults });
        const res = await this.http.post<{ issues: JiraIssue[]; nextPageToken?: string }>(
          '/search/jql',
          body
        );
        return res.data;
      }, `${operationName}:page(${nextPageToken ?? 'start'})`);

      allIssues.push(...batch.issues);
      nextPageToken = batch.nextPageToken;

      // Stop when Jira returns fewer results than requested (last page)
      if (batch.issues.length < maxResults) break;
    } while (nextPageToken);

    logger.debug(`${operationName} fetched ${allIssues.length} issues`);
    return allIssues;
  }
}
