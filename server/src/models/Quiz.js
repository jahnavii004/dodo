import mongoose from 'mongoose';

const optionSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    text: { type: String, required: true, trim: true, maxlength: 160 },
    isCorrect: { type: Boolean, default: false },
  },
  { _id: false }
);

const questionSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ['MCQ', 'MULTI', 'TRUE_FALSE', 'TYPE_ANSWER', 'POLL'],
      required: true,
      default: 'MCQ',
    },
    text: { type: String, required: true, trim: true, maxlength: 300 },
    imageUrl: { type: String, default: '' },
    options: { type: [optionSchema], default: [] },
    acceptedAnswers: { type: [String], default: [] },
    timeLimitSec: { type: Number, min: 5, max: 120, default: 20 },
    pointsMultiplier: { type: Number, enum: [0, 1, 2], default: 1 },
    order: { type: Number, default: 0 },
    difficulty: { type: String, enum: ['EASY', 'MEDIUM', 'HARD'], default: 'MEDIUM' },
    bloomTag: { type: String, default: '' },
  },
  { _id: true }
);

const quizSchema = new mongoose.Schema(
  {
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    title: { type: String, required: true, trim: true, maxlength: 140 },
    description: { type: String, trim: true, maxlength: 500, default: '' },
    coverUrl: { type: String, default: '' },
    visibility: {
      type: String,
      enum: ['PRIVATE', 'PUBLIC'],
      default: 'PRIVATE',
      index: true,
    },
    subject: { type: String, trim: true, maxlength: 60, default: 'General', index: true },
    questions: { type: [questionSchema], default: [] },
    timesPlayed: { type: Number, default: 0 },
    isFlagged: { type: Boolean, default: false, index: true },
    moderationStatus: {
      type: String,
      enum: ['APPROVED', 'PENDING', 'HIDDEN'],
      default: 'APPROVED',
    },
  },
  { timestamps: true }
);

quizSchema.index({ title: 'text', description: 'text', subject: 'text' });

export const Quiz = mongoose.model('Quiz', quizSchema);
