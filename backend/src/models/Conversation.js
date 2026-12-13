import mongoose from 'mongoose'
import { applyJsonTransform } from './plugins.js'

const { Schema } = mongoose

/**
 * A stored assistant exchange. Only the sanitised question and reply are kept,
 * so identity numbers and verification codes are never written to this collection.
 */
const conversationSchema = new Schema(
  {
    accountId: { type: String, required: true, index: true },
    language: { type: String, enum: ['en', 'ta', 'tanglish'], default: 'en' },
    intent: { type: String, default: '' },
    message: { type: String, required: true, maxlength: 2000 },
    reply: { type: String, required: true, maxlength: 4000 },
    schemeIds: { type: [String], default: [] },
    source: { type: String, enum: ['grounded-rules', 'live-ai', 'rule-based'], default: 'rule-based' },
  },
  { timestamps: true },
)

conversationSchema.index({ createdAt: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 90 })

applyJsonTransform(conversationSchema)

export const Conversation = mongoose.model('Conversation', conversationSchema)
