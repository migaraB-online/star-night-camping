import { MAX_UPLOAD_BYTES, type UploadType } from '@star-night/shared';
import express, { type Request, type RequestHandler } from 'express';
import { AppError } from '../../../lib/app-error.js';

const NAMES: Record<UploadType, string> = {
  'image/jpeg': 'JPG',
  'image/png': 'PNG',
  'image/webp': 'WebP',
  'application/pdf': 'PDF',
};

/** Looks at the first bytes, because a name or a browser can say anything. */
export function fileType(data: Buffer): UploadType | undefined {
  const starts = (hex: string) => data.subarray(0, hex.length / 2).toString('hex') === hex;
  if (starts('ffd8ff')) return 'image/jpeg';
  if (starts('89504e470d0a1a0a')) return 'image/png';
  if (starts('255044462d')) return 'application/pdf';
  if (starts('52494646') && data.toString('latin1', 8, 12) === 'WEBP') return 'image/webp';
  return undefined;
}

const readBody = express.raw({ type: () => true, limit: MAX_UPLOAD_BYTES });

/**
 * Reads a file that is sent as the whole request body. Put it after the permission check, so
 * nobody else can send us big files. Then get the file with `receivedFile`.
 */
export const receiveFile: RequestHandler = (req, res, next) => {
  readBody(req, res, (error?: unknown) => {
    const tooLarge = error instanceof Error && 'status' in error && error.status === 413;
    next(tooLarge ? new AppError('VALIDATION_ERROR', 'The file can be up to 5 MB') : error);
  });
};

/** The file from the request, if it really is one of the allowed types. */
export function receivedFile(req: Request, allowed: readonly UploadType[]): Buffer {
  const data: unknown = req.body;
  if (!Buffer.isBuffer(data) || data.length === 0) {
    throw new AppError('VALIDATION_ERROR', 'Please choose a file');
  }
  const type = fileType(data);
  if (!type || !allowed.includes(type)) {
    const names = allowed.map((name) => NAMES[name]).join(', ');
    throw new AppError('VALIDATION_ERROR', `Please use one of these file types: ${names}`);
  }
  return data;
}
