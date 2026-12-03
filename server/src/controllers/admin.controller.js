import { User } from '../models/User.js';
import { Quiz } from '../models/Quiz.js';
import { Game } from '../models/Game.js';
import { gameManager } from '../realtime/game.manager.js';
import { AppError, asyncHandler } from '../middlewares/error.middleware.js';

export const getMetrics = asyncHandler(async (_req, res) => {
  const live = gameManager.getLiveMetrics();
  const [totalUsers, totalQuizzes, totalGames, publicQuizzes] = await Promise.all([
    User.countDocuments(),
    Quiz.countDocuments(),
    Game.countDocuments(),
    Quiz.countDocuments({ visibility: 'PUBLIC' }),
  ]);

  res.json({
    success: true,
    data: {
      liveGames: live.liveGames,
      onlinePlayers: live.onlinePlayers,
      activeGamesList: live.games,
      totalUsers,
      totalQuizzes,
      publicQuizzes,
      totalGames,
    },
  });
});

export const listUsers = asyncHandler(async (req, res) => {
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 20));
  const search = (req.query.search || '').trim();

  const filter = {};
  if (search) {
    filter.$or = [
      { name: { $regex: search, $options: 'i' } },
      { email: { $regex: search, $options: 'i' } },
    ];
  }

  const [items, total] = await Promise.all([
    User.find(filter)
      .sort('-createdAt')
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    User.countDocuments(filter),
  ]);

  res.json({
    success: true,
    data: {
      items,
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  });
});

export const updateUser = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) {
    throw new AppError('User not found', 404, 'NOT_FOUND');
  }

  if (String(user._id) === String(req.user._id) && req.body.isActive === false) {
    throw new AppError('Admin cannot deactivate own account', 400, 'INVALID_OPERATION');
  }

  if (typeof req.body.isActive === 'boolean') {
    user.isActive = req.body.isActive;
  }
  if (req.body.role && ['HOST', 'ADMIN'].includes(req.body.role)) {
    user.role = req.body.role;
  }

  await user.save();
  res.json({
    success: true,
    data: user,
    message: 'User updated',
  });
});

export const listPublicQuizzesForModeration = asyncHandler(async (req, res) => {
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 20));
  const search = (req.query.search || '').trim();

  const filter = { visibility: 'PUBLIC' };
  if (search) {
    filter.$or = [
      { title: { $regex: search, $options: 'i' } },
      { subject: { $regex: search, $options: 'i' } },
    ];
  }

  const [items, total] = await Promise.all([
    Quiz.find(filter)
      .populate('ownerId', 'name email')
      .sort('-createdAt')
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Quiz.countDocuments(filter),
  ]);

  res.json({
    success: true,
    data: {
      items,
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  });
});

export const moderateQuiz = asyncHandler(async (req, res) => {
  const quiz = await Quiz.findById(req.params.id);
  if (!quiz) {
    throw new AppError('Quiz not found', 404, 'NOT_FOUND');
  }

  if (typeof req.body.isFlagged === 'boolean') {
    quiz.isFlagged = req.body.isFlagged;
  }
  if (req.body.moderationStatus && ['APPROVED', 'PENDING', 'HIDDEN'].includes(req.body.moderationStatus)) {
    quiz.moderationStatus = req.body.moderationStatus;
  }
  await quiz.save();

  res.json({
    success: true,
    data: quiz,
    message: 'Quiz moderation updated',
  });
});
