import { rateLimit } from 'express-rate-limit';
import { AppError } from '../lib/app-error.js';

/** Requests per 15 minutes. Use high limits: many customers can share one address on a mobile network. */
export const perAddress = (limit: number) =>
  rateLimit({
    windowMs: 15 * 60_000,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (_req, _res, next) =>
      next(new AppError('RATE_LIMITED', 'Too many attempts. Please try again in 15 minutes.')),
  });
