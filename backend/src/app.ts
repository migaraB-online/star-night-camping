import { randomUUID } from 'node:crypto';
import { API_PREFIX } from '@star-night/shared';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { pinoHttp } from 'pino-http';
import type { Env } from './config/env.js';
import type { Logger } from './lib/logger.js';
import type { SendEmail } from './lib/mailer.js';
import type { Database } from './lib/prisma.js';
import { checkOrigin } from './middleware/check-origin.js';
import { errorHandler, notFound } from './middleware/error-handler.js';
import { loadUser } from './middleware/load-user.js';
import { perAddress } from './middleware/rate-limit.js';
import { bookingRouter } from './modules/booking/routes.js';
import type { FileStorage } from './modules/contracts.js';
import { equipmentRouter } from './modules/equipment/routes.js';
import { experiencesRouter } from './modules/experiences/routes.js';
import { healthRouter } from './modules/health.js';
import { staffOnly } from './modules/platform/access.js';
import { platformRouter } from './modules/platform/routes.js';

interface AppDependencies {
  env: Pick<Env, 'NODE_ENV' | 'WEB_ORIGINS'>;
  logger: Logger;
  db: Database;
  sendEmail: SendEmail;
  files: FileStorage;
  checkDatabase: () => Promise<unknown>;
  /** Requests per address in 15 minutes, for all routes together. */
  requestLimit?: number;
}

/** Builds the app without starting it, so tests can use it directly. */
export function createApp({
  env,
  logger,
  db,
  sendEmail,
  files,
  checkDatabase,
  requestLimit = 3000,
}: AppDependencies) {
  const app = express();

  // In production one proxy sits in front of the app and sets the real client IP.
  if (env.NODE_ENV === 'production') app.set('trust proxy', 1);

  app.use(
    pinoHttp({
      logger,
      genReqId: (_req, res) => {
        const id = randomUUID();
        res.setHeader('X-Request-Id', id);
        return id;
      },
      // No headers or query strings: they can hold cookies and password reset tokens.
      serializers: {
        req: (req: { id: string; method: string; url: string }) => ({
          id: req.id,
          method: req.method,
          path: req.url.split('?')[0],
        }),
        res: (res: { statusCode: number }) => ({ statusCode: res.statusCode }),
      },
      autoLogging: { ignore: (req) => req.url === `${API_PREFIX}/health` },
    }),
  );
  app.use(helmet());
  app.use(cors({ origin: env.WEB_ORIGINS, credentials: true }));
  app.use((_req, res, next) => {
    // Answers can hold personal data, so no browser or server in between may keep a copy.
    res.set('Cache-Control', 'no-store');
    next();
  });
  app.use(express.json({ limit: '100kb' }));

  const webUrl = env.WEB_ORIGINS[0] ?? '';
  const api = express.Router();
  const limit = perAddress(requestLimit);
  // This one reads the database, so it counts. The plain health check never does.
  api.use('/health/ready', limit);
  api.use('/health', healthRouter(checkDatabase));
  // Before the first look at the database, so a flood of requests costs us little.
  api.use(limit);
  api.use(checkOrigin(env.WEB_ORIGINS), cookieParser(), loadUser(db));
  api.use('/admin', staffOnly);
  api.use(
    platformRouter({
      db,
      sendEmail,
      webUrl,
      secureCookies: env.NODE_ENV === 'production',
    }),
    equipmentRouter({ db, files }),
    experiencesRouter({ db }),
    bookingRouter({ db, sendEmail, webUrl }),
  );
  app.use(API_PREFIX, api);

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
