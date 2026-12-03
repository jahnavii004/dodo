import { Router } from 'express';
import {
  getMetrics,
  listUsers,
  updateUser,
  listPublicQuizzesForModeration,
  moderateQuiz,
} from '../controllers/admin.controller.js';
import { requireAuth, requireRole } from '../middlewares/auth.middleware.js';

const router = Router();

router.use(requireAuth, requireRole('ADMIN'));

router.get('/metrics', getMetrics);
router.get('/users', listUsers);
router.patch('/users/:id', updateUser);
router.get('/quizzes', listPublicQuizzesForModeration);
router.patch('/quizzes/:id', moderateQuiz);

export default router;
