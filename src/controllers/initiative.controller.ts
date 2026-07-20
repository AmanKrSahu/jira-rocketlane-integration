import { Request, Response, NextFunction } from 'express';
import { InitiativeService } from '../services/initiative.service';
import { AddInitiativeSchema } from '../dtos/initiative.dto';
import { ValidationError } from '../utils/errors';

export class InitiativeController {
  constructor(private readonly initiativeService: InitiativeService) {}

  addInitiative = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const parsed = AddInitiativeSchema.safeParse(req.body);
      if (!parsed.success) {
        throw new ValidationError(parsed.error.issues.map((i) => i.message).join(', '));
      }

      const { initiativeKey, partnerName } = parsed.data;
      const record = await this.initiativeService.addInitiative(initiativeKey, partnerName);

      res.status(201).json({
        id: record.id,
        jiraInitiativeKey: record.jiraInitiativeKey,
        partnerName: record.partnerName,
        createdAt: record.createdAt,
      });
    } catch (err) {
      next(err);
    }
  };

  listInitiatives = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const initiatives = await this.initiativeService.listInitiatives();
      res.json(
        initiatives.map((i) => ({
          id: i.id,
          jiraInitiativeKey: i.jiraInitiativeKey,
          partnerName: i.partnerName,
          createdAt: i.createdAt,
          releases: i.syncProjects.map((p) => ({
            releaseKey: p.jiraReleaseKey,
            releaseName: p.jiraReleaseName,
            rocketlaneProjectId: p.rocketlaneProjectId,
            syncStatus: p.status,
          })),
        }))
      );
    } catch (err) {
      next(err);
    }
  };

  removeInitiative = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const initiativeKey = String(req.params['initiativeKey']);
      await this.initiativeService.removeInitiative(initiativeKey);
      res.status(204).send();
    } catch (err) {
      next(err);
    }
  };
}
