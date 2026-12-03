import { Router } from 'express';
import { uploadImage } from '../controllers/upload.controller.js';
import { requireAuth, requireRole } from '../middlewares/auth.middleware.js';
import { uploadImageMiddleware } from '../middlewares/upload.middleware.js';

const router = Router();

router.post('/image', requireAuth, requireRole('HOST', 'ADMIN'), uploadImageMiddleware, uploadImage);

export default router;
