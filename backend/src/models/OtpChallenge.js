import mongoose from 'mongoose'
import { applyJsonTransform } from './plugins.js'

const { Schema } = mongoose

/**
 * A phone OTP challenge. Only a keyed hash of the code is stored. MongoDB
 * removes a document once `expiresAt` has passed (TTL index).
 *
 * `purpose` separates the two uses:
 * - `signin`: exchange a code for a session (existing account).
 * - `verify-phone`: prove ownership of a number for registration/profile.
 */
const otpSchema = new Schema(
  {
    phone: { type: String, required: true, match: /^[6-9]\d{9}$/, index: true },
    purpose: { type: String, enum: ['signin', 'verify-phone'], default: 'signin', index: true },
    codeHash: { type: String, required: true },
    attempts: { type: Number, default: 0, min: 0 },
    consumedAt: { type: Date },
    resendAvailableAt: { type: Date },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true },
)

otpSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 })
otpSchema.index({ phone: 1, purpose: 1, createdAt: -1 })

applyJsonTransform(otpSchema)

export const OtpChallenge = mongoose.model('OtpChallenge', otpSchema)
