import { createApp } from './app.js';
import { loadEnv } from './config/env.js';
import { backgroundDone } from './lib/background.js';
import { startEmailQueue } from './lib/email-queue.js';
import { createLogger } from './lib/logger.js';
import { createMailer, withRetries } from './lib/mailer.js';
import { createPrisma } from './lib/prisma.js';
import { createFileStorage } from './modules/equipment/uploads/file-storage.js';
import { startMonthlyReports } from './modules/platform/reports/monthly-email.js';

const env = loadEnv();
const logger = createLogger(env.LOG_LEVEL);
const prisma = createPrisma(env.DATABASE_URL);

const sendEmail = createMailer(env, logger);

const app = createApp({
  env,
  logger,
  db: prisma,
  sendEmail: withRetries(sendEmail),
  files: createFileStorage(env),
  checkDatabase: () => prisma.$queryRaw`SELECT 1`,
});

let stopEmails = async () => {};
let stopReports = async () => {};
const server = app.listen(env.PORT, (error) => {
  if (error) {
    logger.fatal({ err: error }, 'Could not start the server');
    process.exit(1);
  }
  stopEmails = startEmailQueue({ db: prisma, sendEmail, logger });
  stopReports = startMonthlyReports({ db: prisma, webUrl: env.WEB_ORIGINS[0] ?? '', logger });
  logger.info(`API listening on http://localhost:${env.PORT}`);
});

// Finish open requests and their emails before stopping, so a deploy does not cut anyone off.
let stopping = false;
const shutdown = (signal: string) => {
  if (stopping) return;
  stopping = true;
  logger.info(`${signal} received, shutting down`);
  setTimeout(() => process.exit(1), 10_000).unref();
  const jobsStopped = Promise.all([stopEmails(), stopReports()]);
  server.close(async () => {
    await Promise.all([jobsStopped, backgroundDone()]);
    await prisma.$disconnect();
    process.exit(0);
  });
};
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
