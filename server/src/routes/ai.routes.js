import { Router } from 'express';
import { generateQuestions } from '../controllers/ai.controller.js';
import { requireAuth, requireRole } from '../middlewares/auth.middleware.js';
import { uploadPdfMiddleware } from '../middlewares/upload.middleware.js';

const router = Router();

router.post('/generate', requireAuth, requireRole('HOST', 'ADMIN'), uploadPdfMiddleware, generateQuestions);

export default router;
