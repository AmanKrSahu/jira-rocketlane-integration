import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import swaggerUi from 'swagger-ui-express';

import { requestLogger } from './middleware/request-logger.middleware';
import { errorMiddleware } from './middleware/error.middleware';
import { swaggerDocument } from './config/swagger';

import { HealthController } from './controllers/health.controller';
import { SyncController } from './controllers/sync.controller';
import { InitiativeController } from './controllers/initiative.controller';

import { SyncService } from './services/sync.service';
import { InitiativeService } from './services/initiative.service';
import { JiraClient } from './integrations/jira/jira.client';
import { RocketlaneClient } from './integrations/rocketlane/rocketlane.client';
import { SyncProjectRepository } from './repositories/sync-project.repository';
import { SyncPhaseRepository } from './repositories/sync-phase.repository';
import { SyncTaskRepository } from './repositories/sync-task.repository';
import { SyncAttachmentRepository } from './repositories/sync-attachment.repository';
import { TrackedInitiativeRepository } from './repositories/tracked-initiative.repository';

export function createApp(): express.Application {
  const app = express();

  // ── Security & parsing middleware ──
  app.use(helmet());
  app.use(cors());
  app.use(express.json());
  app.use(requestLogger);

  // ── Swagger docs ──
  app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerDocument));

  // ── Dependency wiring ──
  const jiraClient = new JiraClient();
  const rocketlaneClient = new RocketlaneClient();
  const projectRepo = new SyncProjectRepository();
  const phaseRepo = new SyncPhaseRepository();
  const taskRepo = new SyncTaskRepository();
  const attachmentRepo = new SyncAttachmentRepository();
  const initiativeRepo = new TrackedInitiativeRepository();

  const initiativeService = new InitiativeService(initiativeRepo);
  const syncService = new SyncService(
    jiraClient,
    rocketlaneClient,
    projectRepo,
    phaseRepo,
    taskRepo,
    attachmentRepo,
    initiativeRepo
  );

  const healthController = new HealthController();
  const initiativeController = new InitiativeController(initiativeService);
  const syncController = new SyncController(syncService);

  // ── Routes ──
  app.get('/health', healthController.check.bind(healthController));

  // Initiative tracking
  app.post('/initiatives', initiativeController.addInitiative);
  app.get('/initiatives', initiativeController.listInitiatives);
  app.delete('/initiatives/:initiativeKey', initiativeController.removeInitiative);

  // Sync
  app.post('/sync/release', syncController.triggerSync);
  app.get('/sync/:releaseKey', syncController.getSyncStatus);
  app.post('/sync/:releaseKey/resync', syncController.resyncRelease);

  // ── Error handler (must be last) ──
  app.use(errorMiddleware);

  return app;
}
