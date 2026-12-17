import multer from 'multer';
import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { HttpError } from './error.js';

export const uploadDirectory = process.env.VERCEL
  ? '/tmp/civictrack-uploads'
  : path.resolve('uploads');

let uploadDirectoryError = null;
try {
  fs.mkdirSync(uploadDirectory, { recursive: true });
} catch (error) {
  uploadDirectoryError = error;
  console.error(`Unable to initialize upload directory: ${error.message}`);
}

const ext = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' };
const storage = multer.diskStorage({
  destination: (_req, _file, callback) => {
    if (uploadDirectoryError) {
      return callback(new HttpError(500, 'Upload storage is temporarily unavailable'));
    }
    try {
      fs.mkdirSync(uploadDirectory, { recursive: true });
      callback(null, uploadDirectory);
    } catch (error) {
      callback(new HttpError(500, 'Upload storage is temporarily unavailable'));
    }
  },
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
  const handle = await fs.promises.open(file.path, 'r');
  const stat = await handle.stat();
  if (stat.size < 12) {
    await handle.close();
    removeUploadedImage(file);
    throw new HttpError(400, 'The uploaded file is not a valid JPG, PNG, or WebP image');
  }
  const header = Buffer.alloc(12);
  const tail = Buffer.alloc(12);
  await handle.read(header, 0, header.length, 0);
  await handle.read(tail, 0, tail.length, Math.max(0, stat.size - tail.length));
  await handle.close();
  const jpeg = header.length >= 3 && header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff &&
    tail.length >= 2 && tail[tail.length - 2] === 0xff && tail[tail.length - 1] === 0xd9;
  const png = header.length >= 8 &&
    header[0] === 0x89 && header[1] === 0x50 && header[2] === 0x4e && header[3] === 0x47 &&
    header[4] === 0x0d && header[5] === 0x0a && header[6] === 0x1a && header[7] === 0x0a &&
    tail.subarray(4, 8).toString('ascii') === 'IEND';
  const webp = header.length >= 12 &&
    header.subarray(0, 4).toString('ascii') === 'RIFF' &&
    header.subarray(8, 12).toString('ascii') === 'WEBP' &&
    stat.size >= 12 &&
    stat.size - 8 >= header.readUInt32LE(4);
  if (!jpeg && !png && !webp) {
    removeUploadedImage(file);
    throw new HttpError(400, 'The uploaded file is not a valid JPG, PNG, or WebP image');
  }
  return file;
}
