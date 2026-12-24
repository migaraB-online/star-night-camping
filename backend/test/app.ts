import { inject } from 'vitest';
import { createApp } from '../src/app.js';
import { createLogger } from '../src/lib/logger.js';
import type { Email } from '../src/lib/mailer.js';
import { createPrisma } from '../src/lib/prisma.js';
import { createFileStorage } from '../src/modules/equipment/uploads/file-storage.js';

export const origin = 'http://localhost:23000';
export const logger = createLogger('silent');
export const db = createPrisma(inject('databaseUrl'));

/** Every email the app sent, newest last. Empty it with `outbox.length = 0`. */
export const outbox: Email[] = [];

export const buildApp = (options: Partial<Parameters<typeof createApp>[0]> = {}) =>
  createApp({
    env: { NODE_ENV: 'test', WEB_ORIGINS: [origin] },
    logger,
    db,
    sendEmail: async (email) => {
      outbox.push(email);
    },
    files: createFileStorage({}),
    checkDatabase: async () => undefined,
    ...options,
  });
