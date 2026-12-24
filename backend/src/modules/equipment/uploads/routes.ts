import { PHOTO_TYPES, type UploadedPhoto } from '@star-night/shared';
import { Router } from 'express';
import type { FileStorage } from '../../contracts.js';
import { allow } from '../../platform/access.js';
import { receivedFile, receiveFile } from './receive-file.js';

export function uploadsRouter({ files }: { files: FileStorage }) {
  const router = Router();

  router.post('/admin/uploads/photos', allow('catalogue:write'), receiveFile, async (req, res) => {
    const photo = await files.savePhoto(receivedFile(req, PHOTO_TYPES));
    res.status(201).json(photo satisfies UploadedPhoto);
  });

  return router;
}
