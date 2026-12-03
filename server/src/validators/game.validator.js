import { z } from 'zod';

export const createGameSchema = z.object({
  quizId: z.string().trim().min(1, 'quizId is required'),
});

export const joinGameSchema = z.object({
  nickname: z
    .string()
    .trim()
    .min(2, 'Nickname must be 2–15 characters')
    .max(15, 'Nickname must be 2–15 characters'),
});
