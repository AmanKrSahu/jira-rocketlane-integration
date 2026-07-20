import { z } from 'zod';
import dotenv from 'dotenv';

dotenv.config();

const envSchema = z.object({
  PORT: z.string().default('3000'),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),

  JIRA_BASE_URL: z.string().url(),
  JIRA_EMAIL: z.string().email(),
  JIRA_API_TOKEN: z.string().min(1),
  JIRA_PROJECT_KEY: z.string().default('PROJ'),
  JIRA_PROJECT_NAME: z.string().default('Jira Project Name'),

  ROCKETLANE_BASE_URL: z.string().url(),
  ROCKETLANE_API_KEY: z.string().min(1),
  ROCKETLANE_DEFAULT_OWNER_EMAIL: z.string().email(),
  ROCKETLANE_WORKSPACE_API_URL: z.string().url(),
  ROCKETLANE_JIRA_INTEGRATION_ID: z.string().min(1),

  DB_HOST: z.string().default('localhost'),
  DB_PORT: z.string().default('5432'),
  DB_NAME: z.string().default('jira_rocketlane'),
  DB_USER: z.string().default('postgres'),
  DB_PASSWORD: z.string().default('postgres'),

  SYNC_BATCH_SIZE: z.string().default('50'),
  SYNC_RETRY_COUNT: z.string().default('3'),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment variables:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = {
  port: parseInt(parsed.data.PORT, 10),
  nodeEnv: parsed.data.NODE_ENV,
  jira: {
    baseUrl: parsed.data.JIRA_BASE_URL,
    email: parsed.data.JIRA_EMAIL,
    apiToken: parsed.data.JIRA_API_TOKEN,
    projectKey: parsed.data.JIRA_PROJECT_KEY,
    projectName: parsed.data.JIRA_PROJECT_NAME,
  },
  rocketlane: {
    baseUrl: parsed.data.ROCKETLANE_BASE_URL,
    apiKey: parsed.data.ROCKETLANE_API_KEY,
    defaultOwnerEmail: parsed.data.ROCKETLANE_DEFAULT_OWNER_EMAIL,
    workspaceApiUrl: parsed.data.ROCKETLANE_WORKSPACE_API_URL,
    jiraIntegrationId: parsed.data.ROCKETLANE_JIRA_INTEGRATION_ID,
  },
  db: {
    host: parsed.data.DB_HOST,
    port: parseInt(parsed.data.DB_PORT, 10),
    name: parsed.data.DB_NAME,
    user: parsed.data.DB_USER,
    password: parsed.data.DB_PASSWORD,
  },
  sync: {
    batchSize: parseInt(parsed.data.SYNC_BATCH_SIZE, 10),
    retryCount: parseInt(parsed.data.SYNC_RETRY_COUNT, 10),
  },
};
