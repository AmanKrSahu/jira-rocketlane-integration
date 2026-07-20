import { Request, Response, NextFunction } from 'express';
import { SyncService } from '../services/sync.service';
import { TriggerSyncSchema } from '../dtos/sync.dto';
import { ValidationError } from '../utils/errors';
import { logger } from '../utils/logger';

export class SyncController {
  constructor(private readonly syncService: SyncService) {}

  triggerSync = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const parsed = TriggerSyncSchema.safeParse(req.body);
      if (!parsed.success) {
        throw new ValidationError(parsed.error.issues.map((i) => i.message).join(', '));
      }

      const { releaseKey, initiativeKey } = parsed.data;
      logger.info('Sync triggered via API', { releaseKey, initiativeKey });

      const result = await this.syncService.syncRelease(releaseKey, initiativeKey);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  getSyncStatus = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const releaseKey = String(req.params['releaseKey']);
      const status = await this.syncService.getSyncStatus(releaseKey);

      if (!status) {
        res.status(404).json({
          success: false,
          errorCode: 'SYNC_NOT_FOUND',
          message: `No sync record found for release ${releaseKey}`,
        });
        return;
      }

      res.json(status);
    } catch (err) {
      next(err);
    }
  };

  resyncRelease = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const releaseKey = String(req.params['releaseKey']);
      logger.info('Resync triggered via API', { releaseKey });

      const result = await this.syncService.resyncRelease(releaseKey);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };
}
