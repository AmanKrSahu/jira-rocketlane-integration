import { PrismaClient, SyncPhase } from '@prisma/client';
import { getPrismaClient } from '../config/database';

export class SyncPhaseRepository {
  private readonly db: PrismaClient;

  constructor() {
    this.db = getPrismaClient();
  }

  async findByEpicKeyAndProject(jiraEpicKey: string, projectId: string): Promise<SyncPhase | null> {
    return this.db.syncPhase.findUnique({
      where: { jiraEpicKey_projectId: { jiraEpicKey, projectId } },
    });
  }

  async findAllByProject(projectId: string): Promise<SyncPhase[]> {
    return this.db.syncPhase.findMany({ where: { projectId } });
  }

  async create(data: {
    jiraEpicKey: string;
    jiraEpicName: string;
    rocketlanePhaseId: string;
    projectId: string;
  }): Promise<SyncPhase> {
    return this.db.syncPhase.create({ data });
  }

  async update(id: string, data: { jiraEpicName?: string; rocketlanePhaseId?: string }): Promise<SyncPhase> {
    return this.db.syncPhase.update({ where: { id }, data });
  }

  async upsert(data: {
    jiraEpicKey: string;
    jiraEpicName: string;
    rocketlanePhaseId: string;
    projectId: string;
  }): Promise<{ record: SyncPhase; created: boolean }> {
    const existing = await this.findByEpicKeyAndProject(data.jiraEpicKey, data.projectId);
    if (existing) {
      const updated = await this.update(existing.id, {
        jiraEpicName: data.jiraEpicName,
        rocketlanePhaseId: data.rocketlanePhaseId,
      });
      return { record: updated, created: false };
    }
    const created = await this.create(data);
    return { record: created, created: true };
  }
}
