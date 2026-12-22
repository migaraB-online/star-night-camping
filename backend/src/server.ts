import { createApp } from './app.js';
import { loadEnv } from './config/env.js';
import { createLogger } from './lib/logger.js';
import { createMailer } from './lib/mailer.js';
import { createPrisma } from './lib/prisma.js';

const env = loadEnv();
const logger = createLogger(env.LOG_LEVEL);
const prisma = createPrisma(env.DATABASE_URL);

const app = createApp({
  env,
  logger,
  db: prisma,
  sendEmail: createMailer(env, logger),
  checkDatabase: () => prisma.$queryRaw`SELECT 1`,
});

const server = app.listen(env.PORT, (error) => {
  if (error) {
    logger.fatal({ err: error }, 'Could not start the server');
    process.exit(1);
  }
  logger.info(`API listening on http://localhost:${env.PORT}`);
});

// Finish open requests before stopping, so a deploy does not cut anyone off.
let stopping = false;
const shutdown = (signal: string) => {
  if (stopping) return;
  stopping = true;
  logger.info(`${signal} received, shutting down`);
  setTimeout(() => process.exit(1), 10_000).unref();
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
};
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
