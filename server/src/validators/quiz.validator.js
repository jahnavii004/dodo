import { z } from 'zod';

export const optionSchema = z.object({
  id: z.string().trim().min(1).max(40),
  text: z.string().trim().min(1, 'Option text cannot be empty').max(160),
  isCorrect: z.boolean().default(false),
});

export const questionSchema = z
  .object({
    _id: z.string().optional(),
    type: z.enum(['MCQ', 'MULTI', 'TRUE_FALSE', 'TYPE_ANSWER', 'POLL']),
    text: z.string().trim().min(2, 'Question text is required').max(300),
    imageUrl: z.string().trim().max(500).optional().default(''),
    options: z.array(optionSchema).optional().default([]),
    acceptedAnswers: z.array(z.string().trim().min(1).max(100)).optional().default([]),
    timeLimitSec: z.coerce.number().int().min(5).max(120).default(20),
    pointsMultiplier: z.coerce
      .number()
      .int()
      .refine((v) => [0, 1, 2].includes(v), { message: 'Points multiplier must be 0, 1, or 2' })
      .default(1),
    order: z.coerce.number().int().min(0).optional().default(0),
    difficulty: z.enum(['EASY', 'MEDIUM', 'HARD']).optional().default('MEDIUM'),
    bloomTag: z.string().trim().max(50).optional().default(''),
  })
  .superRefine((q, ctx) => {
    if (q.type === 'MCQ') {
      if (q.options.length < 2 || q.options.length > 4) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['options'],
          message: 'MCQ must have 2 to 4 options',
        });
      }
      const correctCount = q.options.filter((o) => o.isCorrect).length;
      if (correctCount !== 1) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['options'],
          message: 'MCQ must have exactly 1 correct option',
        });
      }
    } else if (q.type === 'MULTI') {
      if (q.options.length < 2 || q.options.length > 4) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['options'],
          message: 'MULTI must have 2 to 4 options',
        });
      }
      const correctCount = q.options.filter((o) => o.isCorrect).length;
      if (correctCount < 1) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['options'],
          message: 'MULTI must have at least 1 correct option',
        });
      }
    } else if (q.type === 'TRUE_FALSE') {
      if (q.options.length !== 2) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['options'],
          message: 'TRUE_FALSE must have exactly 2 options',
        });
      }
      const correctCount = q.options.filter((o) => o.isCorrect).length;
      if (correctCount !== 1) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['options'],
          message: 'TRUE_FALSE must have exactly 1 correct option',
        });
      }
    } else if (q.type === 'TYPE_ANSWER') {
      if (!q.acceptedAnswers || q.acceptedAnswers.length < 1) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['acceptedAnswers'],
          message: 'TYPE_ANSWER requires at least 1 accepted answer',
        });
      }
    } else if (q.type === 'POLL') {
      if (q.options.length < 2 || q.options.length > 4) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['options'],
          message: 'POLL must have 2 to 4 options',
        });
      }
    }
  });

export const createQuizSchema = z.object({
  title: z.string().trim().min(2, 'Title must be at least 2 characters').max(140),
  description: z.string().trim().max(500).optional().default(''),
  coverUrl: z.string().trim().max(500).optional().default(''),
  visibility: z.enum(['PRIVATE', 'PUBLIC']).optional().default('PRIVATE'),
  subject: z.string().trim().min(1).max(60).optional().default('General'),
  questions: z.array(questionSchema).optional().default([]),
});

export const updateQuizSchema = createQuizSchema.partial();
