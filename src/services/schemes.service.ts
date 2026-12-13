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
import { API_ROUTES, IS_LIVE_API } from '../lib/api-config'
import { apiRequest } from '../lib/http'

/**
 * Scheme service.
 *
 * Live mode reads the curated catalogue and the deterministic eligibility
 * results from the API, which evaluates the stored profile. Local demo mode
 * keeps the bundled catalogue and evaluates it in the browser.
 */

/** GET /api/schemes */
export async function listSchemes(params?: {
  query?: string
  category?: SchemeCategory | 'all'
  domain?: SchemeDomain | 'all'
}): Promise<Scheme[]> {
  if (IS_LIVE_API) {
    return apiRequest<Scheme[]>(API_ROUTES.schemes, {
      query: {
        query: params?.query,
        category: params?.category !== 'all' ? params?.category : undefined,
        domain: params?.domain !== 'all' ? params?.domain : undefined,
      },
    })
  }

  const query = params?.query?.trim().toLowerCase() ?? ''
  const category = params?.category ?? 'all'
  const domain = params?.domain ?? 'all'

  return delay(
    SCHEMES.filter((scheme) => {
      const matchesQuery =
        !query ||
        scheme.name.toLowerCase().includes(query) ||
        scheme.nameTa.includes(params?.query ?? '') ||
        scheme.summary.toLowerCase().includes(query) ||
        scheme.tags.some((tag) => tag.toLowerCase().includes(query))
      return matchesQuery &&
        (category === 'all' || scheme.category === category) &&
        (domain === 'all' || scheme.domain === domain)
    }),
  )
}

/** GET /api/schemes/:id */
export async function getScheme(id: string): Promise<Scheme | null> {
  if (IS_LIVE_API) {
    try {
      return await apiRequest<Scheme>(API_ROUTES.scheme(id))
    } catch {
      return null
    }
  }
  return delay(SCHEMES.find((scheme) => scheme.id === id) ?? null)
}

/** POST /api/eligibility/check — evaluated on the server against stored data. */
export async function checkEligibility(input: {
  schemeIds?: string[]
  profile: CitizenProfile
  documents: DocumentType[]
}): Promise<EligibilityResult[]> {
  if (IS_LIVE_API) {
    return apiRequest<EligibilityResult[]>(API_ROUTES.eligibilityCheck, {
      method: 'POST',
      body: { schemeIds: input.schemeIds },
    })
  }
  const schemes = input.schemeIds?.length
    ? SCHEMES.filter((scheme) => input.schemeIds?.includes(scheme.id))
    : SCHEMES
  return delay(schemes.map((scheme) => assessScheme(scheme, input.profile, input.documents)), 500)
}

export interface Recommendation {
  scheme: Scheme
  result: EligibilityResult
}

const STATUS_WEIGHT = { eligible: 0, 'more-info': 1, 'not-met': 2 } as const

/** GET /api/schemes/recommendations — sorted results for the signed-in citizen. */
export async function getRecommendations(
  profile: CitizenProfile,
  documents: DocumentType[],
): Promise<Recommendation[]> {
  if (IS_LIVE_API) {
    return apiRequest<Recommendation[]>(API_ROUTES.schemeRecommendations)
  }
  const recommendations = SCHEMES.map((scheme) => ({
    scheme,
    result: assessScheme(scheme, profile, documents),
  })).sort((a, b) => {
    const byStatus = STATUS_WEIGHT[a.result.status] - STATUS_WEIGHT[b.result.status]
    return byStatus !== 0 ? byStatus : a.scheme.name.localeCompare(b.scheme.name)
  })
  return delay(recommendations, 400)
}

export { API_ROUTES }
