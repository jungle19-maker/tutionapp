import fs from 'fs/promises';
import path from 'path';
import crypto from 'crypto';
import { env } from '../config/env.js';
import { cloudinary, hasCloudinary } from '../config/cloudinary.js';

const MIME_TO_EXT = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

/**
 * Verify image magic bytes so renamed non-image files are rejected.
 */
export function detectImageMime(buffer) {
  if (!buffer || buffer.length < 12) return null;
  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'image/jpeg';
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'image/png';
  }
  // WEBP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }
  return null;
}

export async function saveStudentPhoto(buffer, originalName) {
  const detectedMime = detectImageMime(buffer);
  if (!detectedMime || !MIME_TO_EXT[detectedMime]) {
    const err = new Error('Invalid image file. Only valid JPG, PNG, or WEBP images are allowed.');
    err.statusCode = 400;
    throw err;
  }

  if (hasCloudinary) {
    const result = await new Promise((resolve, reject) => {
      const uploadStream = cloudinary.uploader.upload_stream(
        {
          folder: env.cloudinary.folder,
          resource_type: 'image',
          type: 'authenticated', // Private delivery only via signed URL
          transformation: [{ width: 512, height: 512, crop: 'limit', quality: 'auto' }],
        },
        (error, res) => (error ? reject(error) : resolve(res))
      );
      uploadStream.end(buffer);
    });

    return {
      provider: 'cloudinary',
      key: result.public_id,
      mimeType: detectedMime,
      originalName: path.basename(originalName || 'photo'),
      updatedAt: new Date(),
    };
  }

  // Fallback: secure local storage outside express.static
  await fs.mkdir(env.privateUploadsDir, { recursive: true });
  const filename = `${crypto.randomUUID()}.${MIME_TO_EXT[detectedMime]}`;
  const fullPath = path.join(env.privateUploadsDir, filename);
  await fs.writeFile(fullPath, buffer);

  return {
    provider: 'local',
    key: filename,
    mimeType: detectedMime,
    originalName: path.basename(originalName || 'photo'),
    updatedAt: new Date(),
  };
}

export async function saveTestPaperPhoto(buffer, originalName) {
  const detectedMime = detectImageMime(buffer);
  if (!detectedMime || !MIME_TO_EXT[detectedMime]) {
    const err = new Error('Invalid image file. Only valid JPG, PNG, or WEBP images are allowed.');
    err.statusCode = 400;
    throw err;
  }

  if (hasCloudinary) {
    const result = await new Promise((resolve, reject) => {
      const uploadStream = cloudinary.uploader.upload_stream(
        {
          folder: `${env.cloudinary.folder}/test-papers`,
          resource_type: 'image',
          type: 'authenticated',
          transformation: [{ width: 1600, height: 2200, crop: 'limit', quality: 'auto' }],
        },
        (error, res) => (error ? reject(error) : resolve(res))
      );
      uploadStream.end(buffer);
    });

    return {
      provider: 'cloudinary',
      key: result.public_id,
      mimeType: detectedMime,
      originalName: path.basename(originalName || 'test-paper'),
      uploadedAt: new Date(),
    };
  }

  await fs.mkdir(env.privateUploadsDir, { recursive: true });
  const filename = `paper-${crypto.randomUUID()}.${MIME_TO_EXT[detectedMime]}`;
  await fs.writeFile(path.join(env.privateUploadsDir, filename), buffer);

  return {
    provider: 'local',
    key: filename,
    mimeType: detectedMime,
    originalName: path.basename(originalName || 'test-paper'),
    uploadedAt: new Date(),
  };
}

export async function deleteStudentPhoto(photo) {
  if (!photo || photo.provider === 'none' || !photo.key) return;
  try {
    if (photo.provider === 'cloudinary' && hasCloudinary) {
      await cloudinary.uploader.destroy(photo.key, {
        type: 'authenticated',
        resource_type: 'image',
      });
    } else if (photo.provider === 'local') {
      const safeName = path.basename(photo.key);
      await fs.unlink(path.join(env.privateUploadsDir, safeName)).catch(() => {});
    }
  } catch (err) {
    console.warn('[PhotoStorage] Failed to remove old photo:', err.message);
  }
}

export function getCloudinarySignedPhotoUrl(publicId) {
  const expiresAt = Math.floor(Date.now() / 1000) + 300; // 5-minute signed URL
  return cloudinary.url(publicId, {
    type: 'authenticated',
    resource_type: 'image',
    sign_url: true,
    expires_at: expiresAt,
    secure: true,
  });
}

export async function readLocalPhoto(key) {
  const safeName = path.basename(key);
  const fullPath = path.join(env.privateUploadsDir, safeName);
  return fs.readFile(fullPath);
}
