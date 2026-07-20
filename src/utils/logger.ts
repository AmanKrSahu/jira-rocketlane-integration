import 'winston-daily-rotate-file';
import { createLogger, format, transports } from 'winston';
import { env } from '../config/env';

const { combine, timestamp, printf, colorize, errors, splat } = format;

/**
 * Single-line format used by both console and file transports.
 *
 * Output:
 *   2024-01-15 10:23:45 [info] : Server started  {"port":3000,"env":"development"}
 *   2024-01-15 10:23:46 [error] : DB connection failed  Error: ECONNREFUSED\n    at ...
 */
const logFormat = printf(({ level, message, timestamp, stack, ...metadata }) => {
  // Use stack trace when available (errors), otherwise use the plain message
  let msg = `${timestamp} [${level}] : ${stack ?? message} `;

  // Append any extra structured metadata as compact JSON
  const meta = { ...metadata };
  delete meta['service']; // strip the default service tag — already in every line implicitly

  if (Object.keys(meta).length > 0) {
    msg += JSON.stringify(meta);
  }

  return msg;
});

export const logger = createLogger({
  level: env.nodeEnv === 'production' ? 'info' : 'debug',

  // Base format applied to all transports:
  // - timestamp for ordering
  // - errors({ stack: true }) so Error objects include their stack trace
  // - splat() enables printf-style %s / %d / %o interpolation in log messages
  // - json() serialises the final log object (overridden per-transport below)
  format: combine(
    timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
    errors({ stack: true }),
    splat(),
    format.json(),
  ),

  defaultMeta: { service: 'jira-rocketlane-sync' },

  transports: [
    // ── Console ─────────────────────────────────────────────────────────
    // Human-readable colourised output for local development
    new transports.Console({
      format: combine(
        timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
        errors({ stack: true }),
        colorize({ all: true }),
        logFormat,
      ),
    }),

    // ── Daily rotating file ──────────────────────────────────────────────
    // One file per day, kept for 14 days, capped at 20 MB each.
    // Files land in  logs/YYYY-MM-DD-app.log
    new transports.DailyRotateFile({
      dirname: 'logs',
      filename: '%DATE%-app.log',
      datePattern: 'YYYY-MM-DD',
      maxSize: '20m',
      maxFiles: '14d',
      format: combine(
        timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
        errors({ stack: true }),
        logFormat,
      ),
    }),

    // ── Error-only rotating file ─────────────────────────────────────────
    // Dedicated file for errors so they are easy to tail in production.
    new transports.DailyRotateFile({
      dirname: 'logs',
      filename: '%DATE%-error.log',
      datePattern: 'YYYY-MM-DD',
      level: 'error',
      maxSize: '20m',
      maxFiles: '30d',  // keep error logs longer
      format: combine(
        timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
        errors({ stack: true }),
        logFormat,
      ),
    }),
  ],
});
