import mongoose from 'mongoose'
import { applyJsonTransform } from './plugins.js'

const { Schema } = mongoose

/**
 * Metadata for an uploaded document. The file itself is kept outside MongoDB
 * (see `services/storage.js`) and is only served through an authorised route,
 * so the storage key never leaves the server.
 *
 * No raw Aadhaar number is stored. For Aadhaar only the last four digits and a
 * masked reference are kept.
 */
const documentSchema = new Schema(
  {
    citizenId: { type: String, required: true, index: true },
    ownerAccountId: { type: String, required: true, index: true },
    type: { type: String, required: true },
    /** Scheme and application this file belongs to. Empty for wallet uploads. */
    schemeId: { type: String, default: '', index: true },
    applicationId: { type: String, default: '', index: true },
    fileName: { type: String, required: true, maxlength: 160 },
    mimeType: { type: String, required: true, enum: ['application/pdf', 'image/jpeg', 'image/png'] },
    size: { type: Number, required: true, min: 1 },
    /** File name on disk. Never serialised to an API response. */
    storageKey: { type: String, required: true, select: false },
    checksum: { type: String, required: true },
    maskedReference: { type: String, required: true },
    aadhaarLast4: { type: String, default: '' },
    status: {
      type: String,
      enum: ['pending_review', 'verified', 'rejected'],
      default: 'pending_review',
      index: true,
    },
    issuedOn: { type: String, default: '' },
    expiresOn: { type: String, default: '' },
    note: { type: String, default: '', maxlength: 240 },
    reviewedBy: { type: String, default: '' },
    reviewedAt: { type: Date },
    reviewNote: { type: String, default: '', maxlength: 240 },
  },
  { timestamps: true },
)

documentSchema.index({ citizenId: 1, type: 1 })

applyJsonTransform(documentSchema)
documentSchema.set('toJSON', {
  versionKey: false,
  transform(_doc, ret) {
    if (ret._id !== undefined) {
      ret.id = String(ret._id)
      delete ret._id
    }
    delete ret.storageKey
    delete ret.ownerAccountId
    delete ret.aadhaarLast4
    return ret
  },
})

export const DocumentModel = mongoose.model('Document', documentSchema)
