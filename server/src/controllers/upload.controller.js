import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { v2 as cloudinary } from 'cloudinary';
import { fileURLToPath } from 'url';
import { env } from '../config/env.js';
import { AppError, asyncHandler } from '../middlewares/error.middleware.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const UPLOADS_DIR = path.resolve(__dirname, '../../uploads');

export const uploadImage = asyncHandler(async (req, res) => {
  if (!req.file) {
    throw new AppError('No image file provided', 400, 'VALIDATION_ERROR');
  }

  if (env.cloudinaryUrl) {
    cloudinary.config({ cloudinary_url: env.cloudinaryUrl });
    const dataUri = `data:${req.file.mimetype};base64,${req.file.buffer.toString('base64')}`;
    const uploaded = await cloudinary.uploader.upload(dataUri, {
      folder: 'quiz-arena',
    });
    return res.status(201).json({
      success: true,
      data: { url: uploaded.secure_url },
      message: 'Image uploaded to Cloudinary',
    });
  }

  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  const ext = path.extname(req.file.originalname || '.png') || '.png';
  const filename = `${crypto.randomBytes(12).toString('hex')}${ext}`;
  const fullPath = path.join(UPLOADS_DIR, filename);
  await fs.promises.writeFile(fullPath, req.file.buffer);

  res.status(201).json({
    success: true,
    data: { url: `/uploads/${filename}` },
    message: 'Image uploaded',
  });
});
