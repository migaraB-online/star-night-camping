import { pino } from 'pino';
import type { Env } from '../config/env.js';

/** `onError` gets the message of everything that is logged as an error, without the details. */
export const createLogger = (level: Env['LOG_LEVEL'], onError?: (message: string) => void) =>
  pino({
    level,
    hooks: {
      logMethod(args, method, levelNumber) {
        method.apply(this, args);
        if (levelNumber < pino.levels.values.error!) return;
        const message = args.find((arg) => typeof arg === 'string');
        onError?.(message ?? 'Unknown error');
      },
    },
  });

export type Logger = ReturnType<typeof createLogger>;
