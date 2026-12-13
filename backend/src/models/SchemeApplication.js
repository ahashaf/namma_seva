import mongoose from 'mongoose'
import { applyJsonTransform } from './plugins.js'

const { Schema } = mongoose

/**
 * One application per citizen and scheme. Uploaded files live in the Document
 * collection and are linked with `schemeId` / `applicationId`, so the checklist
 * always reads the current review state of each file.
 */
const schemeApplicationSchema = new Schema(
  {
    citizenId: { type: String, required: true, index: true },
    schemeId: { type: String, required: true, index: true },
    status: {
      type: String,
      enum: ['draft', 'submitted', 'under_review', 'approved', 'rejected'],
      default: 'draft',
      index: true,
    },
    submittedAt: { type: Date },
    reviewedBy: { type: String, default: '' },
    reviewedAt: { type: Date },
    reviewNote: { type: String, default: '', maxlength: 240 },
    /** Snapshot of the documents attached at submission time. */
    documents: { type: [{ _id: false, type: String, documentId: String }], default: [] },
  },
  { timestamps: true },
)

schemeApplicationSchema.index({ citizenId: 1, schemeId: 1 }, { unique: true })

applyJsonTransform(schemeApplicationSchema)

export const SchemeApplicationModel = mongoose.model('SchemeApplication', schemeApplicationSchema)
