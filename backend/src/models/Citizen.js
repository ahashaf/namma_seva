import mongoose from 'mongoose'
import {
  CIRCUMSTANCES,
  DOCUMENT_TYPES,
  GENDERS,
  INCOME_RANGES,
  LANGUAGES,
  OCCUPATIONS,
  STATES,
} from '../validators/constants.js'
import { applyJsonTransform } from './plugins.js'

const { Schema } = mongoose

const citizenSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
    // Stored as a STRING (10 digits). Unique, so one number registers one profile.
    phone: {
      type: String,
      required: true,
      trim: true,
      match: [/^[6-9]\d{9}$/, 'Invalid Indian mobile number.'],
    },
    age: { type: Number, required: true, min: 1, max: 120 },
    gender: { type: String, enum: GENDERS, required: true },
    state: { type: String, enum: STATES, required: true },
    district: { type: String, required: true, trim: true, maxlength: 80 },
    language: { type: String, enum: LANGUAGES, default: 'en' },
    household: {
      incomeRange: { type: String, enum: [...INCOME_RANGES, ''], default: '' },
      occupation: { type: String, enum: [...OCCUPATIONS, ''], default: '' },
      householdSize: { type: Number, min: 0, max: 30, default: 0 },
      circumstances: { type: [{ type: String, enum: CIRCUMSTANCES }], default: [] },
    },
    documents: { type: [{ type: String, enum: DOCUMENT_TYPES }], default: [] },
    consent: {
      dataUseAccepted: { type: Boolean, required: true },
      analyticsOptIn: { type: Boolean, default: false },
      shareWithOfficer: { type: Boolean, default: true },
      consentDate: { type: Date },
    },
    accessibility: {
      largeText: { type: Boolean, default: false },
      highContrast: { type: Boolean, default: false },
      reduceMotion: { type: Boolean, default: false },
      voiceReadAloud: { type: Boolean, default: true },
    },
    notificationPrefs: {
      schemes: { type: Boolean, default: true },
      documents: { type: Boolean, default: true },
      services: { type: Boolean, default: true },
      grievances: { type: Boolean, default: true },
    },
    // Fixed values the frontend's CitizenProfile type expects.
    onboardingComplete: { type: Boolean, default: true },
    demo: { type: Boolean, default: false },
  },
  { timestamps: true },
)

// Duplicate protection: the database itself rejects a second profile for one number.
citizenSchema.index({ phone: 1 }, { unique: true })

applyJsonTransform(citizenSchema)

export const Citizen = mongoose.model('Citizen', citizenSchema)
