import { Citizen } from '../models/Citizen.js'
import { DocumentModel as Document } from '../models/Document.js'
import { Scheme } from '../models/Scheme.js'
import { getSchemeById, listSchemes as readCatalogue } from '../services/catalogue.js'
import { assessAll, assessScheme, documentReadiness, profileFacts } from '../services/eligibility.js'
import { ApiError } from '../utils/ApiError.js'
import { asyncHandler } from '../utils/asyncHandler.js'
import { ok } from '../utils/response.js'
import { validateEligibilityQuery } from '../validators/scheme.js'

/** Document types the citizen has uploaded and that were not rejected. */
export async function uploadedDocTypes(citizenId) {
  if (!citizenId) return []
  const docs = await Document.find({ citizenId, status: { $ne: 'rejected' } }).select('type').lean()
  return [...new Set(docs.map((doc) => doc.type))]
}

async function requireCitizenProfile(account) {
  if (!account?.citizenId) {
    throw ApiError.badRequest('Complete your citizen profile before checking scheme eligibility.')
  }
  const citizen = await Citizen.findById(account.citizenId)
  if (!citizen) throw ApiError.notFound('Citizen profile not found. Complete onboarding again.')
  const documents = await uploadedDocTypes(String(citizen._id))
  return { citizen, facts: profileFacts(citizen, documents) }
}

/** GET /api/schemes?query=&category=&domain= — public scheme catalogue. */
export const listSchemes = asyncHandler(async (req, res) => {
  const query = validateEligibilityQuery(req.query)

  // Reads MongoDB and falls back to the bundled catalogue, so the list still
  // renders when the database is unavailable.
  let schemes = await readCatalogue()
  if (query.category) schemes = schemes.filter((scheme) => scheme.category === query.category)
  if (query.domain) schemes = schemes.filter((scheme) => scheme.domain === query.domain)
  schemes.sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name))
  if (query.query) {
    const needle = query.query.toLowerCase()
    schemes = schemes.filter(
      (scheme) =>
        scheme.name.toLowerCase().includes(needle) ||
        (scheme.nameTa ?? '').includes(query.query) ||
        scheme.summary.toLowerCase().includes(needle) ||
        (scheme.tags ?? []).some((tag) => tag.toLowerCase().includes(needle)),
    )
  }
  res.json(ok('Schemes loaded.', schemes))
})

/** GET /api/schemes/recommendations — the signed-in citizen's results. */
export const getRecommendations = asyncHandler(async (req, res) => {
  const { facts } = await requireCitizenProfile(req.account)
  const schemes = await Scheme.find({ active: true }).sort({ name: 1 })
  res.json(ok('Recommendations calculated from your stored profile.', assessAll(schemes, facts)))
})

/** GET /api/schemes/:id */
export const getScheme = asyncHandler(async (req, res) => {
  const scheme = await getSchemeById(req.params.id)
  if (!scheme) throw ApiError.notFound('Scheme not found.')
  res.json(ok('Scheme loaded.', scheme))
})

/**
 * POST /api/eligibility/check
 * Uses the stored profile, never a profile sent by the browser.
 */
export const checkEligibility = asyncHandler(async (req, res) => {
  const { facts } = await requireCitizenProfile(req.account)
  const ids = Array.isArray(req.body?.schemeIds) ? req.body.schemeIds.filter((id) => typeof id === 'string') : []
  const filter = { active: true, ...(ids.length ? { id: { $in: ids } } : {}) }
  const schemes = await Scheme.find(filter).sort({ name: 1 })
  const results = schemes.map((scheme) => assessScheme(scheme, facts))
  res.json(ok('Eligibility checked against the stored profile and documents.', results))
})

/** GET /api/documents/readiness?schemeId= */
export const getDocumentReadiness = asyncHandler(async (req, res) => {
  const schemeId = typeof req.query.schemeId === 'string' ? req.query.schemeId : ''
  if (!schemeId) throw ApiError.badRequest('Select a scheme to compare your documents.')
  const scheme = await Scheme.findOne({ id: schemeId, active: true })
  if (!scheme) throw ApiError.notFound('Scheme not found.')
  const { facts } = await requireCitizenProfile(req.account)
  res.json(ok('Document readiness calculated.', documentReadiness(scheme, facts)))
})
