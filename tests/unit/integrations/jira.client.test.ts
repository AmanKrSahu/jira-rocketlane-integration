import axios from 'axios';
import { JiraClient } from '../../../src/integrations/jira/jira.client';

jest.mock('axios');
jest.mock('../../../src/config/env', () => ({
  env: {
    jira: {
      baseUrl: 'https://test.atlassian.net',
      email: 'test@test.com',
      apiToken: 'token',
      projectKey: 'PROJ',
    },
    sync: { batchSize: 50, retryCount: 1, issueTypes: ['Task'] },
  },
}));
jest.mock('../../../src/utils/logger', () => ({
  logger: { debug: jest.fn(), info: jest.fn(), warn: jest.fn(), error: jest.fn() },
}));

const mockedAxios = axios as jest.Mocked<typeof axios>;

describe('JiraClient', () => {
  let client: JiraClient;

  beforeEach(() => {
    jest.clearAllMocks();
    mockedAxios.create.mockReturnValue({
      get: jest.fn(),
      post: jest.fn(),
      interceptors: { response: { use: jest.fn() } },
    } as any);
    client = new JiraClient();
  });

  describe('getRelease', () => {
    it('returns release issue when found', async () => {
      const http = (client as any).http;
      const mockIssue = {
        id: '10001',
        key: 'PROJ-3222',
        fields: {
          summary: 'Client Test',
          issuetype: { name: 'Release', subtask: false },
          status: { name: 'To Do', statusCategory: { key: 'new' } },
        },
      };
      http.get.mockResolvedValue({ data: mockIssue });

      const result = await client.getRelease('PROJ-3222');
      expect(result?.key).toBe('PROJ-3222');
      expect(result?.fields.summary).toBe('Client Test');
    });

    it('returns null when issue is not found (404)', async () => {
      const http = (client as any).http;
      const axiosError = new Error('Request failed with status code 404');
      Object.setPrototypeOf(axiosError, axios.AxiosError.prototype);
      (axiosError as any).response = { status: 404 };
      http.get.mockRejectedValue(axiosError);

      const result = await client.getRelease('PROJ-3222');
      expect(result).toBeNull();
    });
  });
});
