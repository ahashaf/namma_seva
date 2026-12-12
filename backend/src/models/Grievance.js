import mongoose from 'mongoose'
import {
  GRIEVANCE_CATEGORIES,
  GRIEVANCE_STATUSES,
  PRIORITIES,
} from '../validators/constants.js'
import { applyJsonTransform } from './plugins.js'

const { Schema } = mongoose

const timelineSchema = new Schema(
  {
    status: { type: String, enum: GRIEVANCE_STATUSES, required: true },
    at: { type: Date, required: true },
    note: { type: String, required: true, maxlength: 500 },
    by: { type: String, required: true, maxlength: 80 },
  },
  { _id: false },
)

const grievanceSchema = new Schema(
  {
    reference: { type: String, required: true, unique: true },
    // String (not ObjectId ref) so the shared demo citizen ("citizen-demo") can also file complaints.
    citizenId: { type: String, required: true, index: true },
    citizenName: { type: String, required: true, maxlength: 80 },
    category: { type: String, enum: GRIEVANCE_CATEGORIES, required: true, index: true },
    title: { type: String, required: true, maxlength: 120 },
    description: { type: String, required: true, maxlength: 4000 },
    location: {
      address: { type: String, required: true, maxlength: 200 },
      ward: { type: String, required: true, maxlength: 80 },
      city: { type: String, required: true, maxlength: 80 },
      district: { type: String, required: true, maxlength: 80 },
      lat: { type: Number, required: true },
      lng: { type: Number, required: true },
    },
    photoUrl: { type: String },
    photoLabel: { type: String, maxlength: 150 },
    aiAnalysis: {
      detectedCondition: { type: String, required: true },
      confidence: { type: Number, required: true, min: 0, max: 1 },
      suggestedCategory: { type: String, enum: GRIEVANCE_CATEGORIES, required: true },
      suggestedDepartment: { type: String, required: true },
      summary: { type: String, required: true },
      severity: { type: String, enum: PRIORITIES, required: true },
      duplicateOf: { type: String },
      limitations: { type: String, required: true },
    },
    status: { type: String, enum: GRIEVANCE_STATUSES, default: 'submitted', index: true },
    priority: { type: String, enum: PRIORITIES, default: 'medium' },
    department: { type: String, required: true },
    assignedTo: { type: String, default: 'Unassigned', maxlength: 80 },
    officerNote: { type: String, maxlength: 1000 },
    // Idempotency key from the browser: a retried POST returns the original complaint.
    clientRequestId: { type: String },
    timeline: { type: [timelineSchema], default: [] },
  },
  { timestamps: true },
)

grievanceSchema.index(
  { clientRequestId: 1 },
  { unique: true, partialFilterExpression: { clientRequestId: { $type: 'string' } } },
)
grievanceSchema.index({ createdAt: -1 })

applyJsonTransform(grievanceSchema)

export const Grievance = mongoose.model('Grievance', grievanceSchema)
