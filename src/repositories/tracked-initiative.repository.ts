import { PrismaClient, TrackedInitiative } from '@prisma/client';
import { getPrismaClient } from '../config/database';

export class TrackedInitiativeRepository {
  private readonly db: PrismaClient;

  constructor() {
    this.db = getPrismaClient();
  }

  async findAll(): Promise<TrackedInitiative[]> {
    return this.db.trackedInitiative.findMany({ orderBy: { createdAt: 'asc' } });
  }

  async findAllWithProjects() {
    return this.db.trackedInitiative.findMany({
      orderBy: { createdAt: 'asc' },
      include: {
        syncProjects: {
          select: {
            jiraReleaseKey: true,
            jiraReleaseName: true,
            rocketlaneProjectId: true,
            status: true,
          },
          orderBy: { createdAt: 'desc' },
        },
      },
    });
  }

  async findByKey(jiraInitiativeKey: string): Promise<TrackedInitiative | null> {
    return this.db.trackedInitiative.findUnique({ where: { jiraInitiativeKey } });
  }

  async findById(id: string): Promise<TrackedInitiative | null> {
    return this.db.trackedInitiative.findUnique({ where: { id } });
  }

  async create(jiraInitiativeKey: string, partnerName: string): Promise<TrackedInitiative> {
    return this.db.trackedInitiative.create({
      data: { jiraInitiativeKey, partnerName },
    });
  }

  async delete(jiraInitiativeKey: string): Promise<void> {
    await this.db.trackedInitiative.delete({ where: { jiraInitiativeKey } });
  }
}
