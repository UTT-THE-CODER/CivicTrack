import multer from 'multer';
import crypto from 'node:crypto';
import cloudinaryPackage from 'cloudinary';
import { HttpError } from './error.js';

const cloudinary = cloudinaryPackage.v2 || cloudinaryPackage;

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
  secure: true,
});

export const uploadIssueImage = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, callback) => {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype)) {
      return callback(new HttpError(400, 'Only JPG, PNG, and WebP images are allowed'));
    }
    callback(null, true);
  },
});

export function validateUploadedImage(file) {
  if (!file) return;
  if (!Buffer.isBuffer(file.buffer)) {
    throw new HttpError(400, 'The uploaded file is invalid');
  }
  if (file.size > 5 * 1024 * 1024) {
    throw new HttpError(400, 'Image must be 5 MB or smaller');
  }
  const header = file.buffer.subarray(0, 12);
  const tail = file.buffer.subarray(Math.max(0, file.buffer.length - 12));
  const jpeg = header.length >= 3 && header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff &&
    tail.length >= 2 && tail[tail.length - 2] === 0xff && tail[tail.length - 1] === 0xd9;
  const png = header.length >= 8 &&
    header[0] === 0x89 && header[1] === 0x50 && header[2] === 0x4e && header[3] === 0x47 &&
    header[4] === 0x0d && header[5] === 0x0a && header[6] === 0x1a && header[7] === 0x0a &&
    file.buffer.length >= 12 &&
    tail.length >= 12 &&
    tail.subarray(tail.length - 8, tail.length - 4).toString('ascii') === 'IEND';
  const webp = header.length >= 12 &&
    header.subarray(0, 4).toString('ascii') === 'RIFF' &&
    header.subarray(8, 12).toString('ascii') === 'WEBP' &&
    header.readUInt32LE(4) === file.buffer.length - 8;
  if (!jpeg && !png && !webp) {
    throw new HttpError(400, 'The uploaded file is not a valid JPG, PNG, or WebP image');
  }
}

export function uploadIssueImageToCloudinary(file) {
  if (!file) return Promise.resolve(null);
  if (!process.env.CLOUDINARY_CLOUD_NAME || !process.env.CLOUDINARY_API_KEY || !process.env.CLOUDINARY_API_SECRET) {
    throw new HttpError(500, 'Cloudinary is not configured');
  }
  validateUploadedImage(file);
  return new Promise((resolve, reject) => {
    const upload = cloudinary.uploader.upload_stream(
      {
        folder: 'civictrack/issues',
        public_id: crypto.randomBytes(16).toString('hex'),
        resource_type: 'image',
        overwrite: false,
        unique_filename: false,
        allowed_formats: ['jpg', 'png', 'webp'],
      },
      (error, result) => {
        if (error) return reject(new HttpError(500, 'Unable to upload image'));
        resolve({ secureUrl: result.secure_url, publicId: result.public_id });
      },
    );
    upload.end(file.buffer);
  });
}

export async function removeCloudinaryImage(publicId) {
  if (!publicId) return;
  try {
    await cloudinary.uploader.destroy(publicId, { resource_type: 'image', invalidate: true });
  } catch {
    // The database failure remains authoritative; Cloudinary cleanup is best effort.
  }
}
