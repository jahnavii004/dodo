import { Router } from 'express';
import { listLibrary } from '../controllers/quiz.controller.js';
import { requireAuth, requireRole } from '../middlewares/auth.middleware.js';

const router = Router();

router.get('/', requireAuth, requireRole('HOST', 'ADMIN'), listLibrary);

export default router;
