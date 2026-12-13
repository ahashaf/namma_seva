import mongoose from 'mongoose'
import { applyJsonTransform } from './plugins.js'

const { Schema } = mongoose

const ruleSchema = new Schema(
  {
    id: { type: String, required: true },
    field: {
      type: String,
      required: true,
      enum: ['age', 'income', 'occupation', 'householdSize', 'gender', 'state', 'circumstance', 'document'],
    },
    operator: { type: String, required: true, enum: ['gte', 'lte', 'eq', 'in', 'has', 'not-has'] },
    value: { type: Schema.Types.Mixed, required: true },
    label: { type: String, required: true },
  },
  { _id: false },
)

/**
 * A government scheme with structured eligibility rules. The deterministic
 * engine in `services/eligibility.js` reads `rules`; the extra fields make the
 * catalogue filterable without re-reading free text.
 */
const schemeSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true },
    nameTa: { type: String, default: '' },
    category: { type: String, required: true, enum: ['central', 'state'] },
    domain: { type: String, required: true },
    state: { type: String, default: '' },
    summary: { type: String, required: true },
    benefit: { type: String, required: true },
    benefitAmount: { type: String, default: '' },
    tags: { type: [String], default: [] },
    minAge: { type: Number, default: null },
    maxAge: { type: Number, default: null },
    eligibleGender: { type: String, default: null },
    eligibleStates: { type: [String], default: [] },
    incomeLimit: { type: Number, default: null },
    occupations: { type: [String], default: [] },
    rules: { type: [ruleSchema], default: [] },
    requiredDocuments: { type: [String], default: [] },
    officialSource: {
      label: { type: String, required: true },
      url: { type: String, required: true },
    },
    applicationSteps: { type: [String], default: [] },
    processingTime: { type: String, default: '' },
    lastVerified: { type: String, default: '' },
    active: { type: Boolean, default: true },
  },
  { timestamps: true },
)

applyJsonTransform(schemeSchema)

export const Scheme = mongoose.model('Scheme', schemeSchema)
