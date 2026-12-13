import mongoose from 'mongoose'
import { applyJsonTransform } from './plugins.js'

const { Schema } = mongoose

/**
 * A sign-in account. Citizens and officers share this collection and are told
 * apart by `role`; authorisation always reads the role from here, never from the
 * request body.
 *
 * `passwordHash` is excluded from queries by default (`select: false`) and from
 * JSON output, so it cannot leak through an API response.
 */
const accountSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
    email: { type: String, required: true, trim: true, lowercase: true, maxlength: 120 },
    phone: { type: String, required: true, trim: true, match: [/^[6-9]\d{9}$/, 'Invalid Indian mobile number.'] },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ['citizen', 'officer'], required: true, index: true },
    designation: { type: String, trim: true, maxlength: 80 },
    /** Last four digits only. The full Aadhaar number is never stored. */
    aadhaarLast4: { type: String, trim: true, match: [/^$|^\d{4}$/, 'Enter only the last 4 digits.'] },
    /** Family income details captured during registration. */
    annualFamilyIncome: { type: Number, min: 0, max: 100000000 },
    familyMembers: { type: Number, min: 1, max: 30 },
    earningMembers: { type: Number, min: 0, max: 30 },
    incomeSource: {
      type: String,
      enum: ['agriculture', 'daily-wage', 'salaried', 'business', 'pension', 'other'],
    },
    /** Set once the citizen has saved a profile; also used for ownership checks. */
    citizenId: { type: String },
    /** True for the bundled sample accounts created by the seed script. */
    demo: { type: Boolean, default: false },
    active: { type: Boolean, default: true },
    /** Incremented on logout so every earlier token stops working. */
    tokenVersion: { type: Number, default: 0 },
    failedAttempts: { type: Number, default: 0 },
    lockedUntil: { type: Date },
    lastLoginAt: { type: Date },
  },
  { timestamps: true },
)

accountSchema.index({ email: 1 }, { unique: true })
accountSchema.index({ phone: 1 }, { unique: true })

applyJsonTransform(accountSchema)
accountSchema.set('toJSON', {
  versionKey: false,
  transform(_doc, ret) {
    if (ret._id !== undefined) {
      ret.id = String(ret._id)
      delete ret._id
    }
    delete ret.passwordHash
    delete ret.tokenVersion
    return ret
  },
})

export const Account = mongoose.model('Account', accountSchema)
