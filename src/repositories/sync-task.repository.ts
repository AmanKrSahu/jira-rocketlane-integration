import { PrismaClient, SyncTask } from '@prisma/client';
import { getPrismaClient } from '../config/database';

export class SyncTaskRepository {
  private readonly db: PrismaClient;

  constructor() {
    this.db = getPrismaClient();
  }

  async findByTaskKey(jiraTaskKey: string): Promise<SyncTask | null> {
    return this.db.syncTask.findUnique({ where: { jiraTaskKey } });
  }

  async findAllByPhase(phaseId: string): Promise<SyncTask[]> {
    return this.db.syncTask.findMany({ where: { phaseId } });
  }

  async create(data: {
    jiraTaskKey: string;
    jiraTaskName: string;
    jiraStatus: string;
    jiraAssigneeEmail: string | null;
    jiraPriority: string | null;
    jiraStartDate: string | null;
    jiaDueDate: string | null;
    rocketlaneTaskId: string;
    phaseId: string;
  }): Promise<SyncTask> {
    return this.db.syncTask.create({ data });
  }

  async update(
    id: string,
    data: {
      jiraTaskName?: string;
      jiraStatus?: string;
      jiraAssigneeEmail?: string | null;
      jiraPriority?: string | null;
      jiraStartDate?: string | null;
      jiaDueDate?: string | null;
      rocketlaneTaskId?: string;
    }
  ): Promise<SyncTask> {
    return this.db.syncTask.update({ where: { id }, data });
  }
}
