import { z } from 'zod';

/** For photos and payment slips. The API checks it again. */
export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

export const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
export const SLIP_TYPES = ['image/jpeg', 'image/png', 'application/pdf'] as const;
export type UploadType = (typeof PHOTO_TYPES)[number] | (typeof SLIP_TYPES)[number];

/** Save the `fileId` with the product. The `url` is only for showing the photo. */
export const uploadedPhotoSchema = z.object({ fileId: z.string(), url: z.url() });
export type UploadedPhoto = z.infer<typeof uploadedPhotoSchema>;
