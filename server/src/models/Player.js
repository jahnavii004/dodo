import mongoose from 'mongoose';

const playerAnswerSchema = new mongoose.Schema(
  {
    qIndex: { type: Number, required: true },
    optionIds: { type: [String], default: [] },
    text: { type: String, default: '' },
    correct: { type: Boolean, default: false },
    points: { type: Number, default: 0 },
    streakBonus: { type: Number, default: 0 },
    responseMs: { type: Number, default: 0 },
  },
  { _id: false }
);

const playerSchema = new mongoose.Schema(
  {
    gameId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Game',
      required: true,
      index: true,
    },
    nickname: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 15,
    },
    tokenHash: {
      type: String,
      required: true,
      index: true,
    },
    score: {
      type: Number,
      default: 0,
    },
    streak: {
      type: Number,
      default: 0,
    },
    totalResponseMs: {
      type: Number,
      default: 0,
    },
    answers: {
      type: [playerAnswerSchema],
      default: [],
    },
    connected: {
      type: Boolean,
      default: false,
    },
    kicked: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

playerSchema.index({ gameId: 1, score: -1 });
playerSchema.index({ gameId: 1, nickname: 1 });
playerSchema.index({ gameId: 1, tokenHash: 1 }, { unique: true });

export const Player = mongoose.model('Player', playerSchema);
