import { Game } from '../models/Game.js';
import { Quiz } from '../models/Quiz.js';
import { Player } from '../models/Player.js';
import { AppError, asyncHandler } from '../middlewares/error.middleware.js';
import { generatePlayerToken, generateRandomPin, hashToken } from '../utils/token.js';
import { containsProfanity, sanitizeNickname, suggestNicknames } from '../utils/profanity.js';
import { gameManager } from '../realtime/game.manager.js';
import { buildGameReport, buildReportCsv } from '../services/report.service.js';
import { env } from '../config/env.js';

async function allocateUniquePin() {
  for (let i = 0; i < 15; i++) {
    const pin = generateRandomPin();
    const exists = await Game.exists({
      pin,
      status: { $in: ['LOBBY', 'LIVE', 'PAUSED'] },
    });
    if (!exists) return pin;
  }
  throw new AppError('Could not allocate unique PIN, please retry', 500, 'PIN_ALLOCATION_FAILED');
}

export const createGame = asyncHandler(async (req, res) => {
  const { quizId } = req.body;
  const quiz = await Quiz.findById(quizId).lean();
  if (!quiz) {
    throw new AppError('Quiz not found', 404, 'NOT_FOUND');
  }

  const isOwner = String(quiz.ownerId) === String(req.user._id);
  const isPublic = quiz.visibility === 'PUBLIC' && quiz.moderationStatus !== 'HIDDEN';
  if (!isOwner && !isPublic && req.user.role !== 'ADMIN') {
    throw new AppError('You do not have permission to host this quiz', 403, 'FORBIDDEN');
  }

  if (!quiz.questions || quiz.questions.length === 0) {
    throw new AppError('Add at least one question before hosting a game', 400, 'EMPTY_QUIZ');
  }

  const pin = await allocateUniquePin();
  const snapshotQuestions = quiz.questions.map((q, idx) => ({
    _id: String(q._id),
    type: q.type,
    text: q.text,
    imageUrl: q.imageUrl || '',
    options: (q.options || []).map((o) => ({
      id: o.id,
      text: o.text,
      isCorrect: Boolean(o.isCorrect),
    })),
    acceptedAnswers: q.acceptedAnswers || [],
    timeLimitSec: q.timeLimitSec || 20,
    pointsMultiplier: q.pointsMultiplier ?? 1,
    order: idx,
  }));

  const game = await Game.create({
    quizId: quiz._id,
    hostId: req.user._id,
    pin,
    status: 'LOBBY',
    phase: 'LOBBY',
    quizSnapshot: {
      title: quiz.title,
      coverUrl: quiz.coverUrl || '',
      subject: quiz.subject || 'General',
      questions: snapshotQuestions,
    },
  });

  await Quiz.findByIdAndUpdate(quiz._id, { $inc: { timesPlayed: 1 } });
  gameManager.createLiveGame(game);

  res.status(201).json({
    success: true,
    data: {
      gameId: String(game._id),
      pin: game.pin,
      title: game.quizSnapshot.title,
      questionCount: snapshotQuestions.length,
    },
    message: 'Live game created',
  });
});

export const listMyGames = asyncHandler(async (req, res) => {
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 20));
  const filter = { hostId: req.user._id };

  const [items, total] = await Promise.all([
    Game.find(filter)
      .sort('-createdAt')
      .skip((page - 1) * limit)
      .limit(limit)
      .select('pin status phase quizSnapshot.title quizSnapshot.questions startedAt endedAt createdAt')
      .lean(),
    Game.countDocuments(filter),
  ]);

  const gameIds = items.map((g) => g._id);
  const counts = await Player.aggregate([
    { $match: { gameId: { $in: gameIds }, kicked: false } },
    { $group: { _id: '$gameId', count: { $sum: 1 } } },
  ]);
  const countMap = new Map(counts.map((c) => [String(c._id), c.count]));

  const enriched = items.map((g) => ({
    ...g,
    questionCount: g.quizSnapshot?.questions?.length || 0,
    playerCount: countMap.get(String(g._id)) || 0,
    quizSnapshot: { title: g.quizSnapshot?.title },
  }));

  res.json({
    success: true,
    data: {
      items: enriched,
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  });
});

export const getGameByPin = asyncHandler(async (req, res) => {
  const pin = String(req.params.pin || '').trim();
  const game = await Game.findOne({
    pin,
    status: { $in: ['LOBBY', 'LIVE', 'PAUSED'] },
  }).lean();

  if (!game) {
    throw new AppError('No active game found with this PIN', 404, 'GAME_NOT_FOUND');
  }

  const live = gameManager.getByPin(pin);
  res.json({
    success: true,
    data: {
      gameId: String(game._id),
      pin: game.pin,
      title: game.quizSnapshot?.title,
      phase: live ? live.phase : game.phase,
      locked: live ? live.locked : game.locked,
    },
  });
});

export const joinGame = asyncHandler(async (req, res) => {
  const pin = String(req.params.pin || '').trim();
  const nickname = sanitizeNickname(req.body.nickname);

  if (nickname.length < 2 || nickname.length > 15) {
    throw new AppError('Nickname must be 2–15 characters', 400, 'VALIDATION_ERROR');
  }
  if (containsProfanity(nickname)) {
    throw new AppError('Please choose an appropriate nickname', 400, 'PROFANITY_DETECTED');
  }

  const engine = await gameManager.getOrRestoreByPin(pin);
  if (!engine || engine.phase === 'ENDED') {
    throw new AppError('No active game found with this PIN', 404, 'GAME_NOT_FOUND');
  }
  if (engine.locked) {
    throw new AppError('This game lobby is locked by the host', 403, 'LOBBY_LOCKED');
  }

  const activePlayers = engine.getActivePlayers();
  if (activePlayers.length >= env.maxPlayersPerGame) {
    throw new AppError('This game has reached maximum capacity', 409, 'GAME_FULL');
  }

  const existingNames = new Set(activePlayers.map((p) => p.nickname.toLowerCase()));
  if (existingNames.has(nickname.toLowerCase())) {
    const suggestions = suggestNicknames(nickname, existingNames);
    throw new AppError('Nickname is already taken in this game', 409, 'NICKNAME_TAKEN', {
      suggestions,
    });
  }

  const playerToken = generatePlayerToken();
  const tokenHash = hashToken(playerToken);

  const playerDoc = await Player.create({
    gameId: engine.gameId,
    nickname,
    tokenHash,
  });

  const added = engine.addOrRestorePlayer(playerDoc);
  if (!added.ok) {
    await playerDoc.deleteOne();
    throw new AppError(added.message, 409, added.code);
  }

  res.status(201).json({
    success: true,
    data: {
      gameId: engine.gameId,
      pin: engine.pin,
      playerId: String(playerDoc._id),
      nickname: playerDoc.nickname,
      playerToken,
    },
    message: 'Joined game',
  });
});

export const getGameReport = asyncHandler(async (req, res) => {
  const game = await Game.findById(req.params.id).lean();
  if (!game) {
    throw new AppError('Game not found', 404, 'NOT_FOUND');
  }

  if (String(game.hostId) !== String(req.user._id) && req.user.role !== 'ADMIN') {
    throw new AppError('Only the game host can view this report', 403, 'FORBIDDEN');
  }

  const players = await Player.find({ gameId: game._id }).lean();
  const report = buildGameReport(game, players);

  res.json({
    success: true,
    data: report,
  });
});

export const exportGameReportCsv = asyncHandler(async (req, res) => {
  const game = await Game.findById(req.params.id).lean();
  if (!game) {
    throw new AppError('Game not found', 404, 'NOT_FOUND');
  }

  if (String(game.hostId) !== String(req.user._id) && req.user.role !== 'ADMIN') {
    throw new AppError('Only the game host can export this report', 403, 'FORBIDDEN');
  }

  const players = await Player.find({ gameId: game._id }).lean();
  const report = buildGameReport(game, players);
  const csv = buildReportCsv(report);

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="quiz-arena-report-${game.pin}.csv"`);
  res.status(200).send(csv);
});
