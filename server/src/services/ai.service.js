import { GoogleGenAI } from '@google/genai';
import { createRequire } from 'module';
import { env } from '../config/env.js';
import { AppError } from '../middlewares/error.middleware.js';
import { aiDraftResponseSchema } from '../validators/ai.validator.js';

const require = createRequire(import.meta.url);
const pdfParse = require('pdf-parse');

const MAX_EXTRACTED_CHARS = 12000;

export async function extractPdfText(buffer) {
  if (!buffer || !buffer.length) {
    throw new AppError('Empty PDF file', 400, 'INVALID_PDF');
  }
  const data = await pdfParse(buffer);
  const text = (data.text || '').replace(/\s+/g, ' ').trim();
  if (!text || text.length < 30) {
    throw new AppError(
      'Could not extract readable text from this PDF. Please upload a text-based PDF (not a scanned image).',
      400,
      'PDF_NO_TEXT'
    );
  }
  return text.slice(0, MAX_EXTRACTED_CHARS);
}

function buildPrompt({ topic, sourceText, count, types, difficulty }) {
  const typesStr = types.join(', ');
  const contextBlock = sourceText
    ? `Source material (excerpt):\n"""\n${sourceText}\n"""\n`
    : `Topic: "${topic}"\n`;

  return `You are an expert educator creating a live quiz game (Kahoot-style).
Generate exactly ${count} high-quality quiz questions based on the following input.

${contextBlock}
Allowed question types: ${typesStr}.
Target difficulty: ${difficulty}.

Return ONLY valid JSON matching this exact schema:
{
  "questions": [
    {
      "type": "MCQ" | "MULTI" | "TRUE_FALSE" | "TYPE_ANSWER" | "POLL",
      "text": "Concise question text under 200 characters",
      "options": [
        { "id": "opt1", "text": "Option text <= 120 chars", "isCorrect": true },
        { "id": "opt2", "text": "Option text <= 120 chars", "isCorrect": false }
      ],
      "acceptedAnswers": ["only for TYPE_ANSWER"],
      "timeLimitSec": 20,
      "pointsMultiplier": 1,
      "difficulty": "${difficulty}",
      "bloomTag": "Recall | Understand | Apply | Analyze"
    }
  ]
}

Strict rules:
1. For MCQ: 2 to 4 options, EXACTLY ONE option has "isCorrect": true.
2. For MULTI: 2 to 4 options, at least 2 options have "isCorrect": true.
3. For TRUE_FALSE: exactly 2 options ("True" and "False"), EXACTLY ONE has "isCorrect": true.
4. For TYPE_ANSWER: "options" must be [], and "acceptedAnswers" must have 1 to 3 short lowercase accepted answers.
5. For POLL: 2 to 4 options, all "isCorrect": false, "pointsMultiplier": 0.
6. Keep option text <= 120 chars and question text <= 250 chars.
7. Every option id must be unique within its question (e.g. "a", "b", "c", "d").`;
}

export async function generateQuizDrafts({ topic, pdfBuffer, count = 5, types = ['MCQ'], difficulty = 'MEDIUM' }) {
  if (!env.aiApiKey) {
    throw new AppError(
      'AI generation is unavailable: AI_API_KEY (Gemini API key) is not configured on the server.',
      503,
      'AI_KEY_MISSING'
    );
  }

  let sourceText = '';
  if (pdfBuffer) {
    sourceText = await extractPdfText(pdfBuffer);
  } else if (!topic || topic.trim().length < 2) {
    throw new AppError('Provide either a topic or a PDF file to generate questions', 400, 'VALIDATION_ERROR');
  }

  const ai = new GoogleGenAI({ apiKey: env.aiApiKey });
  const prompt = buildPrompt({ topic, sourceText, count, types, difficulty });

  let rawText = '';
  let tokensUsed = 0;

  try {
    const response = await ai.models.generateContent({
      model: env.aiModel,
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        temperature: 0.4,
      },
    });
    rawText = response.text || '';
    tokensUsed = response.usageMetadata?.totalTokenCount || 0;
  } catch (err) {
    throw new AppError(
      `AI provider error: ${err.message || 'Failed to generate questions'}`,
      502,
      'AI_PROVIDER_ERROR'
    );
  }

  let parsedJson;
  try {
    parsedJson = JSON.parse(rawText);
  } catch {
    throw new AppError('AI returned malformed JSON. Please retry.', 502, 'AI_INVALID_JSON');
  }

  const validated = aiDraftResponseSchema.safeParse(parsedJson);
  if (!validated.success) {
    throw new AppError(
      'AI output failed question validation schema. Please retry.',
      502,
      'AI_SCHEMA_MISMATCH',
      validated.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message }))
    );
  }

  const questions = validated.data.questions.map((q, idx) => ({
    ...q,
    order: idx,
  }));

  return {
    questions,
    tokensUsed,
    extractedChars: sourceText.length,
  };
}
