import { z } from 'zod';
import { questionSchema } from './quiz.validator.js';

export const aiGenerateRequestSchema = z.object({
  topic: z.string().trim().max(300).optional().default(''),
  count: z.coerce.number().int().min(1).max(20).default(5),
  types: z
    .union([
      z.array(z.enum(['MCQ', 'MULTI', 'TRUE_FALSE', 'TYPE_ANSWER', 'POLL'])),
      z.string().transform((val) =>
        val
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
      ),
    ])
    .optional()
    .default(['MCQ']),
  difficulty: z.enum(['EASY', 'MEDIUM', 'HARD']).optional().default('MEDIUM'),
});

export const aiDraftResponseSchema = z.object({
  questions: z.array(questionSchema).min(1),
});
