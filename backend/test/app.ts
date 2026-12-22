import { inject } from 'vitest';
import { createApp } from '../src/app.js';
import { createLogger } from '../src/lib/logger.js';
import { createPrisma } from '../src/lib/prisma.js';

export const origin = 'http://localhost:23000';
export const logger = createLogger('silent');
export const db = createPrisma(inject('databaseUrl'));

export const buildApp = (options: Partial<Parameters<typeof createApp>[0]> = {}) =>
  createApp({
    env: { NODE_ENV: 'test', WEB_ORIGINS: [origin] },
    logger,
    db,
    checkDatabase: async () => undefined,
    ...options,
  });
