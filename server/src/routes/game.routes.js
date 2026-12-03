import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import {
  createGame,
  listMyGames,
  getGameByPin,
  joinGame,
  getGameReport,
  exportGameReportCsv,
} from '../controllers/game.controller.js';
import { requireAuth, requireRole } from '../middlewares/auth.middleware.js';
import { validateBody } from '../middlewares/validate.middleware.js';
import { createGameSchema, joinGameSchema } from '../validators/game.validator.js';

const router = Router();

const joinLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 400, // high enough for classroom / 300-player load test from localhost, still stops infinite floods
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: { code: 'RATE_LIMITED', message: 'Too many join attempts, please wait a moment' },
  },
});

router.get('/:pin/info', getGameByPin);
router.post('/:pin/join', joinLimiter, validateBody(joinGameSchema), joinGame);

router.use(requireAuth, requireRole('HOST', 'ADMIN'));
router.get('/', listMyGames);
router.post('/', validateBody(createGameSchema), createGame);
router.get('/:id/report', getGameReport);
router.get('/:id/report.csv', exportGameReportCsv);

export default router;
