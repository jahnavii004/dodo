import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

export const env = {
  port: Number(process.env.PORT) || 5005,
  mongoUri: process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/quiz-arena',
  jwtSecret: process.env.JWT_SECRET || 'dev_quiz_arena_secret_change_me',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  aiApiKey: process.env.AI_API_KEY || process.env.GEMINI_API_KEY || '',
  aiModel: process.env.AI_MODEL || 'gemini-2.5-flash',
  cloudinaryUrl: process.env.CLOUDINARY_URL || '',
  answerGraceMs: Number(process.env.ANSWER_GRACE_MS) || 500,
  maxPlayersPerGame: Number(process.env.MAX_PLAYERS_PER_GAME) || 300,
  nodeEnv: process.env.NODE_ENV || 'development',
};
