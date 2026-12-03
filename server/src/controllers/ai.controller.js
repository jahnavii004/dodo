import { AIJob } from '../models/AIJob.js';
import { aiGenerateRequestSchema } from '../validators/ai.validator.js';
import { generateQuizDrafts } from '../services/ai.service.js';
import { AppError, asyncHandler } from '../middlewares/error.middleware.js';

export const generateQuestions = asyncHandler(async (req, res) => {
  const parsed = aiGenerateRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    const details = parsed.error.issues.map((i) => ({
      path: i.path.join('.'),
      message: i.message,
    }));
    throw new AppError(details[0]?.message || 'Validation failed', 400, 'VALIDATION_ERROR', details);
  }

  const { topic, count, types, difficulty } = parsed.data;
  const pdfBuffer = req.file ? req.file.buffer : null;

  if (!pdfBuffer && (!topic || topic.trim().length < 2)) {
    throw new AppError('Please provide a topic or upload a PDF file', 400, 'VALIDATION_ERROR');
  }

  const job = await AIJob.create({
    hostId: req.user._id,
    source: pdfBuffer ? 'PDF' : 'TOPIC',
    topic: topic || req.file?.originalname || 'PDF Document',
    status: 'PENDING',
  });

  try {
    const result = await generateQuizDrafts({
      topic,
      pdfBuffer,
      count,
      types: types.length ? types : ['MCQ'],
      difficulty,
    });

    job.status = 'COMPLETED';
    job.draftQuestions = result.questions;
    job.tokensUsed = result.tokensUsed;
    await job.save();

    res.json({
      success: true,
      data: {
        jobId: job._id,
        draftQuestions: result.questions,
        tokensUsed: result.tokensUsed,
        extractedChars: result.extractedChars,
      },
      message: `Generated ${result.questions.length} draft questions for review`,
    });
  } catch (err) {
    job.status = 'FAILED';
    job.error = err.message;
    await job.save();
    throw err;
  }
});
