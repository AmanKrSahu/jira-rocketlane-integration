import { TrackedInitiativeRepository } from '../repositories/tracked-initiative.repository';
import { InitiativeAlreadyTrackedError, InitiativeNotFoundError } from '../utils/errors';
import { logger } from '../utils/logger';

export class InitiativeService {
  constructor(private readonly repo: TrackedInitiativeRepository) {}

  async addInitiative(initiativeKey: string, partnerName: string) {
    const existing = await this.repo.findByKey(initiativeKey);
    if (existing) throw new InitiativeAlreadyTrackedError(initiativeKey);

    const record = await this.repo.create(initiativeKey, partnerName);
    logger.info('Initiative added to tracking', { initiativeKey, partnerName });
    return record;
  }

  async listInitiatives() {
    return this.repo.findAllWithProjects();
  }

  async removeInitiative(initiativeKey: string) {
    const existing = await this.repo.findByKey(initiativeKey);
    if (!existing) throw new InitiativeNotFoundError(initiativeKey);

    await this.repo.delete(initiativeKey);
    logger.info('Initiative removed from tracking', { initiativeKey });
  }
}
