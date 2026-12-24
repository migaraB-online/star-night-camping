import { MAX_UPLOAD_BYTES, uploadedPhotoSchema } from '@star-night/shared';
import { api, ApiError } from '@/lib/api';

/** Uploads a product photo. Save the `fileId` it returns with the product. */
export async function uploadPhoto(file: File) {
  // The API checks this too, but here nobody has to wait for the upload first.
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'The file can be up to 5 MB');
  }
  return api('/admin/uploads/photos', uploadedPhotoSchema, { method: 'POST', body: file });
}
