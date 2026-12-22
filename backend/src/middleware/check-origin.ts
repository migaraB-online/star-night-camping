import type { RequestHandler } from 'express';
import { AppError } from '../lib/app-error.js';

const READ_ONLY = new Set(['GET', 'HEAD', 'OPTIONS']);

/** Browsers always send Origin with a change, so another website cannot act for a signed-in user. */
export const checkOrigin =
  (allowed: string[]): RequestHandler =>
  (req, _res, next) => {
    const { origin } = req.headers;
    if (!READ_ONLY.has(req.method) && origin && !allowed.includes(origin)) {
      throw new AppError('FORBIDDEN', 'This website may not make changes');
    }
    next();
  };
