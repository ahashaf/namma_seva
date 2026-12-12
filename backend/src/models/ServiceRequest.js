import mongoose from 'mongoose'
import { SERVICE_REQUEST_STATUSES, SERVICE_REQUEST_TYPES } from '../validators/constants.js'
import { applyJsonTransform } from './plugins.js'

const { Schema } = mongoose

const serviceRequestSchema = new Schema(
  {
    citizenId: { type: String, required: true, index: true },
    type: { type: String, enum: SERVICE_REQUEST_TYPES, required: true },
    title: { type: String, required: true, maxlength: 150 },
    status: { type: String, enum: SERVICE_REQUEST_STATUSES, required: true },
    details: { type: String, required: true, maxlength: 1000 },
    amount: { type: Number, min: 0 },
    reference: { type: String, required: true, unique: true },
    clientRequestId: { type: String },
  },
  { timestamps: true },
)

serviceRequestSchema.index(
  { clientRequestId: 1 },
  { unique: true, partialFilterExpression: { clientRequestId: { $type: 'string' } } },
)

applyJsonTransform(serviceRequestSchema)

export const ServiceRequest = mongoose.model('ServiceRequest', serviceRequestSchema)
