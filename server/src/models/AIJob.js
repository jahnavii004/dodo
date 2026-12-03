import mongoose from 'mongoose';

const aiJobSchema = new mongoose.Schema(
  {
    hostId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    source: {
      type: String,
      enum: ['TOPIC', 'PDF'],
      required: true,
    },
    topic: { type: String, default: '' },
    status: {
      type: String,
      enum: ['PENDING', 'COMPLETED', 'FAILED'],
      default: 'PENDING',
    },
    draftQuestions: {
      type: [mongoose.Schema.Types.Mixed],
      default: [],
    },
    error: { type: String, default: '' },
    tokensUsed: { type: Number, default: 0 },
  },
  { timestamps: true }
);

export const AIJob = mongoose.model('AIJob', aiJobSchema);
