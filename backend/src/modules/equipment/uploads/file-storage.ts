import { createHash, randomUUID } from 'node:crypto';
import type { Env } from '../../../config/env.js';
import { AppError } from '../../../lib/app-error.js';
import type { FileStorage } from '../../contracts.js';

const TIMEOUT = 30_000;
const LINK_SECONDS = 5 * 60;

const nowInSeconds = () => Math.floor(Date.now() / 1000);

/** Keeps files on Cloudinary. Without CLOUDINARY_URL the app starts, but uploads fail. */
export function createFileStorage(
  env: Pick<Env, 'CLOUDINARY_URL'>,
  apiUrl = 'https://api.cloudinary.com',
): FileStorage {
  const account = () => {
    if (!env.CLOUDINARY_URL) throw new Error('CLOUDINARY_URL is not set');
    const { hostname, username, password } = new URL(env.CLOUDINARY_URL);
    return { cloud: hostname, key: username, secret: password };
  };

  /** Adds the signature that proves the request comes from us. */
  const sign = (params: Record<string, string>) => {
    const { key, secret } = account();
    const text = Object.keys(params)
      .sort()
      .map((name) => `${name}=${params[name]}`)
      .join('&');
    const signature = createHash('sha1')
      .update(text + secret)
      .digest('hex');
    return { ...params, api_key: key, signature };
  };

  const upload = async (data: Buffer, params: Record<string, string>) => {
    const form = new FormData();
    const signed = sign({ ...params, timestamp: String(nowInSeconds()) });
    for (const [name, value] of Object.entries(signed)) form.set(name, value);
    form.set('file', new Blob([new Uint8Array(data)]), 'file');

    const res = await fetch(`${apiUrl}/v1_1/${account().cloud}/image/upload`, {
      method: 'POST',
      body: form,
      signal: AbortSignal.timeout(TIMEOUT),
    });
    const body = (await res.json().catch(() => ({}))) as {
      format?: string;
      error?: { message?: string };
    };
    // It starts like a photo, but Cloudinary cannot open it.
    if (res.status === 400) {
      throw new AppError('VALIDATION_ERROR', 'This file could not be opened. Please try another.');
    }
    if (!res.ok || !body.format) {
      throw new Error(`Cloudinary answered ${res.status}: ${body.error?.message ?? 'no reason'}`);
    }
    return body.format;
  };

  const photoUrl: FileStorage['photoUrl'] = (fileId, width = 1200) =>
    `https://res.cloudinary.com/${account().cloud}/image/upload/c_limit,w_${width}/f_auto,q_auto/${fileId}`;

  return {
    photoUrl,

    async savePhoto(data) {
      const fileId = `photos/${randomUUID()}`;
      await upload(data, {
        public_id: fileId,
        type: 'upload',
        allowed_formats: 'jpg,png,webp',
        // Saves a smaller copy instead of the original, which can hold the place it was taken.
        transformation: 'c_limit,h_2000,w_2000',
      });
      return { fileId, url: photoUrl(fileId) };
    },

    async saveSlip(data) {
      const id = `slips/${randomUUID()}`;
      const format = await upload(data, {
        public_id: id,
        // Cloudinary only opens these with a signed link.
        type: 'authenticated',
        allowed_formats: 'jpg,png,pdf',
      });
      return `${id}.${format}`;
    },

    slipLink(fileId) {
      const [, id, format] = /^(slips\/[\w-]+)\.(\w+)$/.exec(fileId) ?? [];
      if (!id || !format) throw new Error('This is not a payment slip');
      const now = nowInSeconds();
      const query = new URLSearchParams(
        sign({
          public_id: id,
          format,
          type: 'authenticated',
          expires_at: String(now + LINK_SECONDS),
          timestamp: String(now),
        }),
      );
      return `${apiUrl}/v1_1/${account().cloud}/image/download?${query}`;
    },
  };
}
