import { PrismaClient, SyncProject, SyncStatus } from '@prisma/client';
import { getPrismaClient } from '../config/database';

export class SyncProjectRepository {
  private readonly db: PrismaClient;

  constructor() {
    this.db = getPrismaClient();
  }

  async findByReleaseKey(jiraReleaseKey: string): Promise<SyncProject | null> {
    return this.db.syncProject.findUnique({ where: { jiraReleaseKey } });
  }

  async create(data: {
    jiraReleaseKey: string;
    jiraReleaseName: string;
    rocketlaneProjectId: string;
    initiativeId: string;
  }): Promise<SyncProject> {
    return this.db.syncProject.create({
      data: { ...data, status: SyncStatus.PENDING },
    });
  }

  async updateStatus(id: string, status: SyncStatus): Promise<SyncProject> {
    return this.db.syncProject.update({ where: { id }, data: { status } });
  }

  async upsert(data: {
    jiraReleaseKey: string;
    jiraReleaseName: string;
    rocketlaneProjectId: string;
    initiativeId: string;
  }): Promise<{ record: SyncProject; created: boolean }> {
    const existing = await this.findByReleaseKey(data.jiraReleaseKey);
    if (existing) {
      const updated = await this.db.syncProject.update({
        where: { id: existing.id },
        data: { jiraReleaseName: data.jiraReleaseName },
      });
      return { record: updated, created: false };
    }
    const created = await this.create(data);
    return { record: created, created: true };
  }
}
