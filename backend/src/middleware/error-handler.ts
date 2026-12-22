import type { ApiErrorBody } from '@star-night/shared';
import type { ErrorRequestHandler, RequestHandler } from 'express';
import { AppError } from '../lib/app-error.js';

export const notFound: RequestHandler = (req) => {
  throw new AppError('NOT_FOUND', `No route for ${req.method} ${req.path}`);
};

/** Express and its body parser mark client mistakes with a 4xx `status`. */
const clientErrorStatus = (error: unknown): number | undefined => {
  if (typeof error !== 'object' || error === null || !('status' in error)) return undefined;
  const { status } = error;
  return typeof status === 'number' && status >= 400 && status < 500 ? status : undefined;
};

export const errorHandler: ErrorRequestHandler = (error, req, res, next) => {
  if (res.headersSent) {
    next(error);
    return;
  }

  let status = 500;
  let body: ApiErrorBody = {
    error: { code: 'INTERNAL_ERROR', message: 'Something went wrong. Please try again.' },
  };

  if (error instanceof AppError) {
    status = error.status;
    body = { error: { code: error.code, message: error.message, details: error.details } };
  } else {
    const clientStatus = clientErrorStatus(error);
    if (clientStatus) {
      status = clientStatus;
      body = { error: { code: 'BAD_REQUEST', message: 'The request could not be read' } };
    }
  }

  // Full details stay in the logs and never reach the client.
  if (status >= 500) req.log.error({ err: error }, 'Request failed');

  res.status(status).json(body);
};
