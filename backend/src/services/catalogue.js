import mongoose from 'mongoose'
import { SCHEMES as BUNDLED_SCHEMES } from '../data/schemes.js'
import { Scheme } from '../models/Scheme.js'
import { assessScheme } from './eligibility.js'

const STATUS_WEIGHT = { eligible: 0, 'more-info': 1, 'not-met': 2 }

let warned = false
const databaseReady = () => mongoose.connection.readyState === 1

/** Shapes a stored scheme like a frontend `Scheme` (id, no Mongo keys). */
export function presentScheme(doc) {
  const rest = { ...doc }
  const id = String(rest.id ?? rest._id)
  delete rest._id
  delete rest.__v
  delete rest.createdAt
  delete rest.updatedAt
  return { ...rest, id }
}

/**
 * Reads the scheme catalogue from MongoDB. If the collection is empty or the
 * database is unreachable, the bundled catalogue is used so the app still works.
 */
export async function listSchemes() {
  if (!databaseReady()) return BUNDLED_SCHEMES.map((scheme) => ({ ...scheme }))

  try {
    const docs = await Scheme.find({ active: { $ne: false } }).sort({ name: 1 }).lean()
    if (docs.length) return docs.map(presentScheme)
  } catch (error) {
    if (!warned) {
      warned = true
      console.warn(`[schemes] MongoDB catalogue unavailable, using bundled data: ${error.message}`)
    }
  }
  return BUNDLED_SCHEMES.map((scheme) => ({ ...scheme }))
}

export async function getSchemeById(id) {
  if (!databaseReady()) {
    const bundled = BUNDLED_SCHEMES.find((scheme) => scheme.id === id)
    return bundled ? { ...bundled } : null
  }

  try {
    const doc = await Scheme.findOne({ id }).lean()
    if (doc) return presentScheme(doc)
  } catch (error) {
    if (!warned) {
      warned = true
      console.warn(`[schemes] MongoDB catalogue unavailable, using bundled data: ${error.message}`)
    }
  }
  const bundled = BUNDLED_SCHEMES.find((scheme) => scheme.id === id)
  return bundled ? { ...bundled } : null
}

/** The smallest profile the AI needs. No name, phone, email or document number. */
export function toAiProfile(citizen) {
  const household = citizen.household ?? {}
  return {
    age: citizen.age ?? null,
    gender: citizen.gender ?? null,
    state: citizen.state ?? null,
    district: citizen.district ?? null,
    householdIncomeRange: household.incomeRange || null,
    occupation: household.occupation || null,
    householdSize: household.householdSize || null,
    circumstances: household.circumstances ?? [],
    documentsAvailable: citizen.documents ?? [],
  }
}

/** Runs the verified rules for every catalogue entry. */
export function assessCatalogue(schemes, citizen) {
  const documents = citizen.documents ?? []
  return schemes.map((scheme) => ({
    scheme,
    result: assessScheme(scheme, citizen, documents),
  }))
}

/**
 * Schemes worth sending to the AI: eligible and nearly-eligible first. If none
 * qualify, a few "not met" entries are kept so the model can explain why.
 */
export function shortlistSchemes(assessed, limit = 8) {
  const sorted = [...assessed].sort((a, b) => {
    const byStatus = STATUS_WEIGHT[a.result.status] - STATUS_WEIGHT[b.result.status]
    if (byStatus !== 0) return byStatus
    return a.scheme.name.localeCompare(b.scheme.name)
  })
  const relevant = sorted.filter((item) => item.result.status !== 'not-met')
  return (relevant.length ? relevant : sorted).slice(0, limit)
}

/** Compact, factual scheme data for the prompt. No URLs: the UI supplies links. */
export function toAiScheme(item) {
  const { scheme, result } = item
  return {
    id: scheme.id,
    name: scheme.name,
    category: scheme.category,
    domain: scheme.domain,
    benefit: scheme.benefit,
    benefitAmount: scheme.benefitAmount ?? null,
    eligibilityStatus: result.status,
    metCriteria: result.met,
    unmetCriteria: result.unmet,
    missingInformation: result.missingInfo,
  }
}
