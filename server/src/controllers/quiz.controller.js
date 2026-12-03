import { Quiz } from '../models/Quiz.js';
import { AppError, asyncHandler } from '../middlewares/error.middleware.js';

function parsePagination(query) {
  const page = Math.max(1, parseInt(query.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, parseInt(query.limit, 10) || 20));
  const sort = query.sort || '-createdAt';
  const search = (query.search || '').trim();
  return { page, limit, sort, search };
}

export const listMyQuizzes = asyncHandler(async (req, res) => {
  const { page, limit, sort, search } = parsePagination(req.query);
  const filter = { ownerId: req.user._id };

  if (search) {
    filter.$or = [
      { title: { $regex: search, $options: 'i' } },
      { subject: { $regex: search, $options: 'i' } },
    ];
  }

  const [items, total] = await Promise.all([
    Quiz.find(filter)
      .sort(sort)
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

export const createQuiz = asyncHandler(async (req, res) => {
  const questions = (req.body.questions || []).map((q, idx) => ({
    ...q,
    order: idx,
  }));

  const quiz = await Quiz.create({
    ...req.body,
    questions,
    ownerId: req.user._id,
  });

  res.status(201).json({
    success: true,
    data: quiz,
    message: 'Quiz created',
  });
});

export const getQuiz = asyncHandler(async (req, res) => {
  const quiz = await Quiz.findById(req.params.id).populate('ownerId', 'name').lean();
  if (!quiz) {
    throw new AppError('Quiz not found', 404, 'NOT_FOUND');
  }

  const isOwner = String(quiz.ownerId?._id || quiz.ownerId) === String(req.user._id);
  const isAdmin = req.user.role === 'ADMIN';
  const isPublic = quiz.visibility === 'PUBLIC' && quiz.moderationStatus !== 'HIDDEN';

  if (!isOwner && !isAdmin && !isPublic) {
    throw new AppError('You do not have permission to view this quiz', 403, 'FORBIDDEN');
  }

  res.json({
    success: true,
    data: quiz,
  });
});

export const updateQuiz = asyncHandler(async (req, res) => {
  const quiz = await Quiz.findById(req.params.id);
  if (!quiz) {
    throw new AppError('Quiz not found', 404, 'NOT_FOUND');
  }

  if (String(quiz.ownerId) !== String(req.user._id) && req.user.role !== 'ADMIN') {
    throw new AppError('Only the quiz owner can edit this quiz', 403, 'FORBIDDEN');
  }

  const updates = { ...req.body };
  if (Array.isArray(updates.questions)) {
    updates.questions = updates.questions.map((q, idx) => ({
      ...q,
      order: idx,
    }));
  }

  Object.assign(quiz, updates);
  await quiz.save();

  res.json({
    success: true,
    data: quiz,
    message: 'Quiz saved',
  });
});

export const deleteQuiz = asyncHandler(async (req, res) => {
  const quiz = await Quiz.findById(req.params.id);
  if (!quiz) {
    throw new AppError('Quiz not found', 404, 'NOT_FOUND');
  }

  if (String(quiz.ownerId) !== String(req.user._id) && req.user.role !== 'ADMIN') {
    throw new AppError('Only the quiz owner can delete this quiz', 403, 'FORBIDDEN');
  }

  await quiz.deleteOne();
  res.json({
    success: true,
    data: null,
    message: 'Quiz deleted',
  });
});

export const duplicateQuiz = asyncHandler(async (req, res) => {
  const source = await Quiz.findById(req.params.id).lean();
  if (!source) {
    throw new AppError('Quiz not found', 404, 'NOT_FOUND');
  }

  const isOwner = String(source.ownerId) === String(req.user._id);
  const isPublic = source.visibility === 'PUBLIC' && source.moderationStatus !== 'HIDDEN';
  if (!isOwner && !isPublic && req.user.role !== 'ADMIN') {
    throw new AppError('Cannot copy a private quiz owned by another user', 403, 'FORBIDDEN');
  }

  const copiedQuestions = (source.questions || []).map((q, idx) => {
    const { _id, ...rest } = q;
    return { ...rest, order: idx };
  });

  const duplicate = await Quiz.create({
    ownerId: req.user._id,
    title: `${source.title} (Copy)`,
    description: source.description,
    coverUrl: source.coverUrl,
    visibility: 'PRIVATE',
    subject: source.subject,
    questions: copiedQuestions,
  });

  res.status(201).json({
    success: true,
    data: duplicate,
    message: 'Quiz copied to your library',
  });
});

export const listLibrary = asyncHandler(async (req, res) => {
  const { page, limit, sort, search } = parsePagination(req.query);
  const subject = (req.query.subject || '').trim();

  const filter = {
    visibility: 'PUBLIC',
    moderationStatus: { $ne: 'HIDDEN' },
  };

  if (subject && subject !== 'ALL') {
    filter.subject = { $regex: `^${subject}$`, $options: 'i' };
  }

  if (search) {
    filter.$or = [
      { title: { $regex: search, $options: 'i' } },
      { description: { $regex: search, $options: 'i' } },
      { subject: { $regex: search, $options: 'i' } },
    ];
  }

  const [items, total] = await Promise.all([
    Quiz.find(filter)
      .populate('ownerId', 'name')
      .sort(sort)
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
