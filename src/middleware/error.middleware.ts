import { Request, Response, NextFunction } from 'express';
import { AppError } from '../utils/errors';
import { logger } from '../utils/logger';

export function errorMiddleware(
  err: unknown,
  req: Request,
  res: Response,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  next: NextFunction
): void {
  if (err instanceof AppError) {
    logger.warn('Application error', {
      errorCode: err.errorCode,
      message: err.message,
      statusCode: err.statusCode,
      path: req.path,
    });
    res.status(err.statusCode).json({
      success: false,
      errorCode: err.errorCode,
      message: err.message,
    });
    return;
  }

  // Serialize Error objects properly — { err } logs as {} because Error fields are non-enumerable
  const errDetails =
    err instanceof Error
      ? { message: err.message, stack: err.stack, name: err.name }
      : { raw: String(err) };

  logger.error('Unhandled error', { ...errDetails, path: req.path });
  res.status(500).json({
    success: false,
    errorCode: 'INTERNAL_SERVER_ERROR',
    message: err instanceof Error ? err.message : 'An unexpected error occurred',
  });
}
