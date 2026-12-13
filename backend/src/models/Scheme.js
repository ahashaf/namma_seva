import mongoose from 'mongoose'

const { Schema } = mongoose

const ruleSchema = new Schema(
  {
    id: { type: String, required: true },
    field: { type: String, required: true },
    operator: { type: String, required: true },
    // A string, number or list of strings, depending on the rule.
    value: { type: Schema.Types.Mixed, required: true },
    label: { type: String, required: true },
  },
  { _id: false },
)

const sourceSchema = new Schema(
  {
    label: { type: String, required: true },
    url: { type: String, required: true },
  },
  { _id: false },
)

/**
 * The verified scheme catalogue. `_id` is the public slug (for example
 * "pm-ujjwala"), so API clients and prompt data use the same stable id.
 */
const schemeSchema = new Schema(
  {
    _id: { type: String },
    name: { type: String, required: true },
    nameTa: { type: String, required: true },
    category: { type: String, enum: ['central', 'state'], required: true },
    domain: { type: String, required: true },
    state: { type: String },
    summary: { type: String, required: true },
    benefit: { type: String, required: true },
    benefitAmount: { type: String },
    tags: { type: [String], default: [] },
    rules: { type: [ruleSchema], default: [] },
    requiredDocuments: { type: [String], default: [] },
    officialSource: { type: sourceSchema, required: true },
    applicationSteps: { type: [String], default: [] },
    processingTime: { type: String, required: true },
  },
  { timestamps: true },
)

schemeSchema.set('toJSON', {
  transform(_doc, ret) {
    ret.id = String(ret._id)
    delete ret._id
    delete ret.__v
    return ret
  },
})

export const Scheme = mongoose.model('Scheme', schemeSchema)
