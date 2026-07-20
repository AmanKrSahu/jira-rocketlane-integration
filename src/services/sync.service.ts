import { SyncStatus } from '@prisma/client';
import { env } from '../config/env';
import { JiraClient } from '../integrations/jira/jira.client';
import { RocketlaneClient } from '../integrations/rocketlane/rocketlane.client';
import { JiraMapper } from '../mappers/jira.mapper';
import { mapJiraStatusToRocketlane, mapJiraPriorityToRocketlane } from '../mappers/status.mapper';
import { SyncProjectRepository } from '../repositories/sync-project.repository';
import { SyncPhaseRepository } from '../repositories/sync-phase.repository';
import { SyncTaskRepository } from '../repositories/sync-task.repository';
import { SyncAttachmentRepository } from '../repositories/sync-attachment.repository';
import { TrackedInitiativeRepository } from '../repositories/tracked-initiative.repository';
import { JiraAttachment, JiraTask } from '../models/jira.model';
import { SyncResult } from '../models/sync.model';
import {
  JiraReleaseNotFoundError,
  JiraProjectMismatchError,
  InitiativeNotTrackedError,
} from '../utils/errors';
import { logger } from '../utils/logger';

/** Rocketlane IDs are integers but stored as strings in the DB — convert at the boundary */
function rlId(id: string): number {
  return parseInt(id, 10);
}

export class SyncService {
  constructor(
    private readonly jiraClient: JiraClient,
    private readonly rocketlaneClient: RocketlaneClient,
    private readonly projectRepo: SyncProjectRepository,
    private readonly phaseRepo: SyncPhaseRepository,
    private readonly taskRepo: SyncTaskRepository,
    private readonly attachmentRepo: SyncAttachmentRepository,
    private readonly initiativeRepo: TrackedInitiativeRepository
  ) {}

  // ── Public API ──────────────────────────────────────────────────────────

  async syncRelease(releaseKey: string, initiativeKey: string): Promise<SyncResult> {
    logger.info('Starting sync', { releaseKey, initiativeKey });

    this.validateProjectKey(releaseKey);

    const initiative = await this.initiativeRepo.findByKey(initiativeKey);
    if (!initiative) throw new InitiativeNotTrackedError(initiativeKey);

    // Step 1: Load the Release issue from Jira
    const releaseIssue = await this.jiraClient.getRelease(releaseKey);
    if (!releaseIssue) throw new JiraReleaseNotFoundError(releaseKey);

    const releaseName = releaseIssue.fields.summary;
    const projectName = `${releaseKey} - ${releaseName}`;
    logger.info('Jira release loaded', { releaseKey, releaseName });

    // Step 2: Ensure Rocketlane project exists
    const { record: syncProject, created: projectCreated } = await this.syncProject(
      releaseKey, releaseName, projectName, initiative.id, initiative.partnerName
    );

    await this.projectRepo.updateStatus(syncProject.id, SyncStatus.IN_PROGRESS);

    let phasesCreated = 0;
    let tasksCreated = 0;

    try {
      // Step 3: Fetch all Epics that are children of this Release
      const epicIssues = await this.jiraClient.getEpicsByRelease(releaseKey);
      logger.info('Epics fetched', { count: epicIssues.length });

      for (const epicIssue of epicIssues) {
        // Step 4: Ensure Rocketlane phase exists
        const { rocketlanePhaseId, dbPhaseId, created: phaseCreated } = await this.syncPhase(
          epicIssue.key,
          epicIssue.fields.summary,
          syncProject.id,
          syncProject.rocketlaneProjectId
        );
        if (phaseCreated) phasesCreated++;

        // Step 5: Fetch tasks under this epic
        const taskIssues = await this.jiraClient.getTasksByEpic(epicIssue.key);
        logger.info('Tasks fetched', { epicKey: epicIssue.key, count: taskIssues.length });

        // Step 6: Sync each task with full field mapping + attachments
        for (const taskIssue of taskIssues) {
          const jiraTask = JiraMapper.toJiraTask(taskIssue);
          const { rlTaskId, created } = await this.syncTask(
            jiraTask,
            rocketlanePhaseId,   // RL integer phase ID (string form)
            dbPhaseId,           // DB sync_phases.id UUID (FK for sync_tasks)
            syncProject.rocketlaneProjectId
          );
          if (created) tasksCreated++;

          // Step 7: Sync Jira attachments → Rocketlane files (idempotent)
          await this.syncAttachments(jiraTask.attachments, rlTaskId);
        }
      }

      await this.projectRepo.updateStatus(syncProject.id, SyncStatus.COMPLETED);
      logger.info('Sync completed', { releaseKey, phasesCreated, tasksCreated });

      return { success: true, projectCreated, phasesCreated, tasksCreated };
    } catch (error) {
      await this.projectRepo.updateStatus(syncProject.id, SyncStatus.FAILED);
      throw error;
    }
  }

  async resyncRelease(releaseKey: string): Promise<SyncResult> {
    logger.info('Starting resync (reconciliation)', { releaseKey });

    const existing = await this.projectRepo.findByReleaseKey(releaseKey);
    if (!existing) throw new JiraReleaseNotFoundError(releaseKey);

    const initiative = await this.initiativeRepo.findById(existing.initiativeId);
    if (!initiative) throw new InitiativeNotTrackedError('unknown');

    return this.syncRelease(releaseKey, initiative.jiraInitiativeKey);
  }

  async getSyncStatus(releaseKey: string) {
    const record = await this.projectRepo.findByReleaseKey(releaseKey);
    if (!record) return null;

    const initiative = await this.initiativeRepo.findById(record.initiativeId);
    return {
      releaseKey: record.jiraReleaseKey,
      rocketlaneProjectId: record.rocketlaneProjectId,
      initiativeKey: initiative?.jiraInitiativeKey ?? null,
      partnerName: initiative?.partnerName ?? null,
      status: record.status,
    };
  }

  // ── Private helpers ─────────────────────────────────────────────────────

  private validateProjectKey(releaseKey: string): void {
    if (!releaseKey.startsWith(env.jira.projectKey)) {
      throw new JiraProjectMismatchError(releaseKey);
    }
  }

  private async syncProject(
    releaseKey: string,
    releaseName: string,
    projectName: string,
    initiativeId: string,
    partnerName: string
  ) {
    const existing = await this.projectRepo.findByReleaseKey(releaseKey);
    if (existing) {
      logger.info('Project already mapped', { releaseKey, rlProjectId: existing.rocketlaneProjectId });
      return { record: existing, created: false };
    }

    let rlProject = await this.rocketlaneClient.getProjectByName(projectName);
    if (!rlProject) {
      rlProject = await this.rocketlaneClient.createProject({ name: projectName, partnerName });
      logger.info('Rocketlane project created', { name: projectName, projectId: rlProject.projectId });
    }

    const { record, created } = await this.projectRepo.upsert({
      jiraReleaseKey: releaseKey,
      jiraReleaseName: releaseName,
      rocketlaneProjectId: String(rlProject.projectId),
      initiativeId,
    });

    return { record, created };
  }

  private async syncPhase(
    epicKey: string,
    epicName: string,
    syncProjectId: string,
    rocketlaneProjectIdStr: string
  ): Promise<{ rocketlanePhaseId: string; dbPhaseId: string; created: boolean }> {
    const rlProjectId = rlId(rocketlaneProjectIdStr);

    const existing = await this.phaseRepo.findByEpicKeyAndProject(epicKey, syncProjectId);
    if (existing) {
      if (existing.jiraEpicName !== epicName) {
        logger.info('Epic renamed — updating phase mapping', {
          epicKey, old: existing.jiraEpicName, new: epicName,
        });
        await this.phaseRepo.update(existing.id, { jiraEpicName: epicName });
      }
      return { rocketlanePhaseId: existing.rocketlanePhaseId, dbPhaseId: existing.id, created: false };
    }

    let rlPhase = await this.rocketlaneClient.getPhaseByName(rlProjectId, epicName);
    if (!rlPhase) {
      rlPhase = await this.rocketlaneClient.createPhase({
        phaseName: epicName,
        projectId: rlProjectId,
      });
      logger.info('Rocketlane phase created', { phaseName: epicName, phaseId: rlPhase.phaseId });
    }

    const dbPhase = await this.phaseRepo.create({
      jiraEpicKey: epicKey,
      jiraEpicName: epicName,
      rocketlanePhaseId: String(rlPhase.phaseId),
      projectId: syncProjectId,
    });

    return { rocketlanePhaseId: String(rlPhase.phaseId), dbPhaseId: dbPhase.id, created: true };
  }

  private async syncTask(
    jiraTask: JiraTask,
    rocketlanePhaseIdStr: string,  // RL integer phase ID stored as string
    dbPhaseId: string,             // sync_phases.id UUID — FK for sync_tasks
    rocketlaneProjectIdStr: string
  ): Promise<{ rlTaskId: string; created: boolean }> {
    const rlProjectId = rlId(rocketlaneProjectIdStr);
    const rlPhaseId = rlId(rocketlanePhaseIdStr);

    const existing = await this.taskRepo.findByTaskKey(jiraTask.key);

    let rlTaskId: number;
    let created = false;

    if (existing) {
      // ── Already mapped: reconcile field changes ──────────────────────────
      rlTaskId = rlId(existing.rocketlaneTaskId);

      const fieldsChanged =
        existing.jiraTaskName !== jiraTask.name ||
        existing.jiraStatus !== jiraTask.status ||
        existing.jiraAssigneeEmail !== (jiraTask.assigneeEmail ?? null) ||
        existing.jiraPriority !== (jiraTask.priority ?? null) ||
        existing.jiraStartDate !== (jiraTask.startDate ?? null) ||
        existing.jiaDueDate !== (jiraTask.dueDate ?? null);

      if (fieldsChanged) {
        logger.info('Task fields changed — updating Rocketlane task', { key: jiraTask.key });
        await this.rocketlaneClient.updateTask(rlTaskId, {
          taskName: jiraTask.name,
          taskDescription: jiraTask.description,
          startDate: jiraTask.startDate,
          dueDate: jiraTask.dueDate,
        });
        await this.taskRepo.update(existing.id, {
          jiraTaskName: jiraTask.name,
          jiraStatus: jiraTask.status,
          jiraAssigneeEmail: jiraTask.assigneeEmail ?? null,
          jiraPriority: jiraTask.priority ?? null,
          jiraStartDate: jiraTask.startDate ?? null,
          jiaDueDate: jiraTask.dueDate ?? null,
        });
      }
    } else {
      // ── New task: create in Rocketlane ───────────────────────────────────
      let rlTask = await this.rocketlaneClient.getTaskByName(rlProjectId, rlPhaseId, jiraTask.name);

      if (!rlTask) {
        rlTask = await this.rocketlaneClient.createTask({
          taskName: jiraTask.name,
          projectId: rlProjectId,
          phaseId: rlPhaseId,
          taskDescription: jiraTask.description,
          startDate: jiraTask.startDate,
          dueDate: jiraTask.dueDate,
          jiraIssueKey: jiraTask.jiraIssueKey,
        });
        logger.info('Rocketlane task created', { taskName: jiraTask.name, taskId: rlTask.taskId });
      }

      rlTaskId = rlTask.taskId;
      created = true;

      await this.taskRepo.create({
        jiraTaskKey: jiraTask.key,
        jiraTaskName: jiraTask.name,
        jiraStatus: jiraTask.status,
        jiraAssigneeEmail: jiraTask.assigneeEmail ?? null,
        jiraPriority: jiraTask.priority ?? null,
        jiraStartDate: jiraTask.startDate ?? null,
        jiaDueDate: jiraTask.dueDate ?? null,
        rocketlaneTaskId: String(rlTaskId),
        phaseId: dbPhaseId,
      });
    }

    // Always ensure the Jira link is established — idempotent (409 = already linked = OK)
    // Called for both new AND existing tasks so resync catches tasks created before this feature
    await this.rocketlaneClient.linkJiraIssue(rlTaskId, jiraTask.jiraIssueKey);

    return { rlTaskId: String(rlTaskId), created };
  }

  private async syncAttachments(
    attachments: JiraAttachment[],
    rlTaskIdStr: string
  ): Promise<void> {
    if (!attachments.length) return;

    const rlTaskId = rlId(rlTaskIdStr);
    const taskDbRecord = await this.resolveTaskDbId(rlTaskIdStr);
    if (!taskDbRecord) return;

    for (const attachment of attachments) {
      const alreadySynced = await this.attachmentRepo.findByJiraId(attachment.id);
      if (alreadySynced) {
        logger.debug('Attachment already synced', { jiraAttachmentId: attachment.id });
        continue;
      }

      try {
        logger.info('Syncing attachment', { filename: attachment.filename, size: attachment.size });
        const fileBuffer = await this.jiraClient.downloadAttachment(attachment.content);
        await this.rocketlaneClient.uploadTaskFile(rlTaskId, fileBuffer, attachment.filename, attachment.mimeType);
        await this.attachmentRepo.create({
          jiraAttachmentId: attachment.id,
          filename: attachment.filename,
          taskId: taskDbRecord,
        });
        logger.info('Attachment synced', { filename: attachment.filename });
      } catch (err) {
        logger.error('Failed to sync attachment', { filename: attachment.filename, err });
      }
    }
  }

  private async resolveTaskDbId(rocketlaneTaskId: string): Promise<string | null> {
    const record = await this.taskRepo['db'].syncTask.findFirst({
      where: { rocketlaneTaskId },
      select: { id: true },
    });
    return record?.id ?? null;
  }
}
