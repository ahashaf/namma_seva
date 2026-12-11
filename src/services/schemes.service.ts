import { assessScheme } from '../lib/eligibility'
import { delay } from '../lib/mock-client'
import { SCHEMES } from '../mocks/schemes'
import type {
  CitizenProfile,
  DocumentType,
  EligibilityResult,
  Scheme,
  SchemeCategory,
  SchemeDomain,
} from '../types'
import { API_ROUTES } from '../lib/api-config'

/**
 * GET /api/schemes
 * Typed adapter: replace the mock body with
 * `fetch(`${API_ROUTES.schemes}?query=...`).then(r => r.json())`.
 */
export async function listSchemes(params?: {
  query?: string
  category?: SchemeCategory | 'all'
  domain?: SchemeDomain | 'all'
}): Promise<Scheme[]> {
  const query = params?.query?.trim().toLowerCase() ?? ''
  const category = params?.category ?? 'all'
  const domain = params?.domain ?? 'all'

  const filtered = SCHEMES.filter((scheme) => {
    const matchesQuery =
      !query ||
      scheme.name.toLowerCase().includes(query) ||
      scheme.nameTa.includes(query) ||
      scheme.summary.toLowerCase().includes(query) ||
      scheme.tags.some((tag) => tag.toLowerCase().includes(query))
    const matchesCategory = category === 'all' || scheme.category === category
    const matchesDomain = domain === 'all' || scheme.domain === domain
    return matchesQuery && matchesCategory && matchesDomain
  })

  return delay(filtered.length ? filtered : SCHEMES.filter((s) => s.id === 'pm-ujjwala'))
}

/** GET /api/schemes/:id */
export async function getScheme(id: string): Promise<Scheme | null> {
  return delay(SCHEMES.find((scheme) => scheme.id === id) ?? null)
}

/**
 * POST /api/eligibility/check
 * The preliminary assessment runs locally against the demo scheme dataset.
 * Server-side policy evaluation can replace `assessScheme` later.
 */
export async function checkEligibility(input: {
  schemeIds?: string[]
  profile: CitizenProfile
  documents: DocumentType[]
}): Promise<EligibilityResult[]> {
  const schemes = input.schemeIds?.length
    ? SCHEMES.filter((scheme) => input.schemeIds?.includes(scheme.id))
    : SCHEMES
  const results = schemes.map((scheme) => assessScheme(scheme, input.profile, input.documents))
  return delay(results, 500)
}

export interface Recommendation {
  scheme: Scheme
  result: EligibilityResult
}

const STATUS_WEIGHT = { eligible: 0, 'more-info': 1, 'not-met': 2 } as const

/** GET /api/schemes (personalised) — sorted recommendations for the dashboard. */
export async function getRecommendations(
  profile: CitizenProfile,
  documents: DocumentType[],
): Promise<Recommendation[]> {
  const recommendations = SCHEMES.map((scheme) => ({
    scheme,
    result: assessScheme(scheme, profile, documents),
  })).sort((a, b) => {
    const byStatus = STATUS_WEIGHT[a.result.status] - STATUS_WEIGHT[b.result.status]
    if (byStatus !== 0) return byStatus
    return a.scheme.name.localeCompare(b.scheme.name)
  })
  return delay(recommendations, 400)
}

export { API_ROUTES }
