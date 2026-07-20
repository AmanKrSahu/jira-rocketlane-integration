import { Request, Response } from 'express';
import { getPrismaClient } from '../config/database';

export class HealthController {
  async check(req: Request, res: Response): Promise<void> {
    try {
      await getPrismaClient().$queryRaw`SELECT 1`;
      res.json({ status: 'UP', database: 'UP' });
    } catch {
      res.status(503).json({ status: 'DOWN', database: 'DOWN' });
    }
  }
}
