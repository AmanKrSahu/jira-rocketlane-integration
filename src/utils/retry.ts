import { logger } from './logger';

interface RetryOptions {
  maxAttempts: number;
  delayMs: number;
  backoffMultiplier?: number;
  shouldRetry?: (error: unknown) => boolean;
}

export async function withRetry<T>(
  fn: () => Promise<T>,
  options: RetryOptions,
  operationName: string
): Promise<T> {
  const { maxAttempts, delayMs, backoffMultiplier = 2, shouldRetry } = options;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (error) {
      const isLast = attempt === maxAttempts;
      const retriable = shouldRetry ? shouldRetry(error) : true;

      if (isLast || !retriable) {
        logger.error(`${operationName} failed after ${attempt} attempt(s)`, { error });
        throw error;
      }

      const wait = delayMs * Math.pow(backoffMultiplier, attempt - 1);
      logger.warn(`${operationName} attempt ${attempt} failed, retrying in ${wait}ms`, { error });
      await sleep(wait);
    }
  }

  throw new Error(`${operationName} exhausted all retry attempts`);
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
