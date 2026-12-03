import mongoose from 'mongoose';

const gameSchema = new mongoose.Schema(
  {
    quizId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Quiz',
      required: true,
      index: true,
    },
    hostId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    pin: {
      type: String,
      required: true,
      match: /^\d{6}$/,
    },
    status: {
      type: String,
      enum: ['LOBBY', 'LIVE', 'PAUSED', 'ENDED'],
      default: 'LOBBY',
      index: true,
    },
    locked: {
      type: Boolean,
      default: false,
    },
    quizSnapshot: {
      title: { type: String, required: true },
      coverUrl: { type: String, default: '' },
      subject: { type: String, default: 'General' },
      questions: { type: [mongoose.Schema.Types.Mixed], required: true },
    },
    currentIndex: {
      type: Number,
      default: -1,
    },
    phase: {
      type: String,
      enum: ['LOBBY', 'QUESTION', 'REVEAL', 'LEADERBOARD', 'PODIUM', 'ENDED'],
      default: 'LOBBY',
    },
    startedAt: { type: Date },
    endedAt: { type: Date },
  },
  { timestamps: true }
);

// PIN is unique only while a game is active (not ENDED)
gameSchema.index(
  { pin: 1 },
  {
    unique: true,
    partialFilterExpression: { status: { $in: ['LOBBY', 'LIVE', 'PAUSED'] } },
  }
);

export const Game = mongoose.model('Game', gameSchema);
