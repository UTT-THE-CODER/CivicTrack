import multer from 'multer';
import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { HttpError } from './error.js';

const uploadDir = path.resolve('uploads');
fs.mkdirSync(uploadDir, { recursive: true });
const ext = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' };
const storage = multer.diskStorage({
  destination: uploadDir,
  filename: (_req, file, callback) => {
    const extension = ext[file.mimetype] || '.bin';
    callback(null, `${crypto.randomBytes(16).toString('hex')}${extension}`);
  },
});

export const uploadIssueImage = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, callback) => {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype)) {
      return callback(new HttpError(400, 'Only JPG, PNG, and WebP images are allowed'));
    }
    callback(null, true);
  }
});

export function removeUploadedImage(file) {
  if (!file?.path) return;
  fs.unlink(file.path, () => {});
}

export async function validateUploadedImage(file) {
  if (!file) return null;
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype)) {
    removeUploadedImage(file);
    throw new HttpError(400, 'Only JPG, PNG, and WebP images are allowed');
  }
  const header = await fs.promises.readFile(file.path);
  const jpeg = header.length >= 3 && header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff;
  const png = header.length >= 8 &&
    header[0] === 0x89 && header[1] === 0x50 && header[2] === 0x4e && header[3] === 0x47 &&
    header[4] === 0x0d && header[5] === 0x0a && header[6] === 0x1a && header[7] === 0x0a;
  const webp = header.length >= 12 &&
    header.subarray(0, 4).toString('ascii') === 'RIFF' &&
    header.subarray(8, 12).toString('ascii') === 'WEBP';
  if (!jpeg && !png && !webp) {
    removeUploadedImage(file);
    throw new HttpError(400, 'The uploaded file is not a valid JPG, PNG, or WebP image');
  }
  return file;
}
