import { PrismaClient, SyncAttachment } from '@prisma/client';
import { getPrismaClient } from '../config/database';

export class SyncAttachmentRepository {
  private readonly db: PrismaClient;

  constructor() {
    this.db = getPrismaClient();
  }

  async findByJiraId(jiraAttachmentId: string): Promise<SyncAttachment | null> {
    return this.db.syncAttachment.findUnique({ where: { jiraAttachmentId } });
  }

  async findAllByTask(taskId: string): Promise<SyncAttachment[]> {
    return this.db.syncAttachment.findMany({ where: { taskId } });
  }

  async create(data: {
    jiraAttachmentId: string;
    filename: string;
    taskId: string;
  }): Promise<SyncAttachment> {
    return this.db.syncAttachment.create({ data });
  }
}
