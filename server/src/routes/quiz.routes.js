import { Router } from 'express';
import {
  listMyQuizzes,
  createQuiz,
  getQuiz,
  updateQuiz,
  deleteQuiz,
  duplicateQuiz,
} from '../controllers/quiz.controller.js';
import { requireAuth, requireRole } from '../middlewares/auth.middleware.js';
import { validateBody } from '../middlewares/validate.middleware.js';
import { createQuizSchema, updateQuizSchema } from '../validators/quiz.validator.js';

const router = Router();

router.use(requireAuth, requireRole('HOST', 'ADMIN'));

router.get('/', listMyQuizzes);
router.post('/', validateBody(createQuizSchema), createQuiz);
router.get('/:id', getQuiz);
router.patch('/:id', validateBody(updateQuizSchema), updateQuiz);
router.delete('/:id', deleteQuiz);
router.post('/:id/duplicate', duplicateQuiz);

export default router;
