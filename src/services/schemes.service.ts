import { assessScheme, DOCUMENT_LABELS } from '../lib/eligibility'
import { delay } from '../lib/mock-client'
import { SCHEMES } from '../mocks/schemes'
import { API_ROUTES, IS_LIVE_API } from '../lib/api-config'
import { apiRequest } from '../lib/http'
import type {
  CitizenProfile,
  DocumentType,
  EligibilityResult,
  NextBestAction,
  Scheme,
  SchemeCategory,
  SchemeDomain,
} from '../types'

/**
 * Scheme catalogue and recommendations.
 *
 * In live mode the catalogue comes from MongoDB (through the API) and the
 * personalised plan comes from the authenticated `/recommendations` endpoint:
 * verified rules decide eligibility, the AI ranks and explains the shortlist.
 * The bundled catalogue and the local rule order remain the fallback.
 */

function localCatalogue(params?: {
  query?: string
  category?: SchemeCategory | 'all'
  domain?: SchemeDomain | 'all'
}) {
  const query = params?.query?.trim().toLowerCase() ?? ''
  const category = params?.category ?? 'all'
  const domain = params?.domain ?? 'all'

  return SCHEMES.filter((scheme) => {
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
}

/** GET /api/schemes */
export async function listSchemes(params?: {
  query?: string
  category?: SchemeCategory | 'all'
  domain?: SchemeDomain | 'all'
}): Promise<Scheme[]> {
  if (IS_LIVE_API) {
    try {
      const schemes = await apiRequest<Scheme[]>(API_ROUTES.schemes, {
        query: {
          query: params?.query?.trim() ?? '',
          category: params?.category && params.category !== 'all' ? params.category : undefined,
          domain: params?.domain && params.domain !== 'all' ? params.domain : undefined,
        },
      })
      if (Array.isArray(schemes) && schemes.length) return schemes
    } catch {
      // Use the bundled catalogue.
    }
  }
  const filtered = localCatalogue(params)
  return delay(filtered.length ? filtered : SCHEMES.filter((s) => s.id === 'pm-ujjwala'))
}

/** GET /api/schemes/:id */
export async function getScheme(id: string): Promise<Scheme | null> {
  if (IS_LIVE_API) {
    try {
      return await apiRequest<Scheme>(API_ROUTES.scheme(id))
    } catch {
      // Use the bundled catalogue.
    }
  }
  return delay(SCHEMES.find((scheme) => scheme.id === id) ?? null)
}

/**
 * POST /api/eligibility/check
 * The preliminary assessment runs locally against the scheme catalogue.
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

export interface RecommendationPlan {
  items: Recommendation[]
  nextAction: NextBestAction | null
  source: 'ai' | 'rule-based' | 'local'
}

const STATUS_WEIGHT = { eligible: 0, 'more-info': 1, 'not-met': 2 } as const

function localRecommendations(profile: CitizenProfile, documents: DocumentType[]): Recommendation[] {
  return SCHEMES.map((scheme) => ({
    scheme,
    result: assessScheme(scheme, profile, documents),
  })).sort((a, b) => {
    const byStatus = STATUS_WEIGHT[a.result.status] - STATUS_WEIGHT[b.result.status]
    if (byStatus !== 0) return byStatus
    return a.scheme.name.localeCompare(b.scheme.name)
  })
}

function localNextAction(
  documents: DocumentType[],
  recommendations: Recommendation[],
): NextBestAction | null {
  const top =
    recommendations.find((item) => item.result.status !== 'not-met') ?? recommendations[0]
  if (!top) return null

  const missing = top.scheme.requiredDocuments.filter((doc) => !documents.includes(doc))
  if (missing.length) {
    const label = DOCUMENT_LABELS[missing[0]] ?? missing[0]
    return {
      title: `Add your ${label}`,
      description: `${top.scheme.name} needs this document before you can apply.`,
      to: '/app/documents',
      schemeId: top.scheme.id,
    }
  }
  if (top.result.status === 'eligible') {
    return {
      title: `Review ${top.scheme.name} and apply`,
      description:
        'The preliminary check is positive. Read the application steps before you visit the office.',
      to: `/app/schemes/${top.scheme.id}`,
      schemeId: top.scheme.id,
    }
  }
  return {
    title: 'Add the missing profile details',
    description:
      top.result.missingInfo.slice(0, 2).join('; ') ||
      'Some criteria could not be checked with the current profile.',
    to: '/app/profile',
    schemeId: top.scheme.id,
  }
}

interface BackendPlan {
  source?: 'ai' | 'rule-based'
  generatedAt?: string
  items?: {
    schemeId: string
    status: EligibilityResult['status']
    met?: string[]
    unmet?: string[]
    missingInfo?: string[]
    explanation?: string
  }[]
  nextAction?: NextBestAction | null
}

/**
 * GET /api/recommendations — ranked schemes plus the next best action.
 * Unknown scheme ids from the server are ignored, so the UI only shows
 * catalogue entries it can link to.
 */
export async function getRecommendationPlan(
  profile: CitizenProfile,
  documents: DocumentType[],
): Promise<RecommendationPlan> {
  if (IS_LIVE_API) {
    try {
      const plan = await apiRequest<BackendPlan>(API_ROUTES.recommendations, {
        timeoutMs: 30_000,
      })
      const byId = new Map(SCHEMES.map((scheme) => [scheme.id, scheme]))
      const items: Recommendation[] = []
      for (const item of plan.items ?? []) {
        const scheme = byId.get(item.schemeId)
        if (!scheme) continue
        items.push({
          scheme,
          result: {
            schemeId: scheme.id,
            status: item.status,
            met: item.met ?? [],
            unmet: item.unmet ?? [],
            missingInfo: item.missingInfo ?? [],
            explanation: item.explanation ?? '',
            checkedAt: plan.generatedAt ?? new Date().toISOString(),
          },
        })
      }
      if (items.length) {
        return {
          items,
          nextAction: plan.nextAction ?? null,
          source: plan.source === 'ai' ? 'ai' : 'rule-based',
        }
      }
    } catch {
      // Use the local rule-based plan.
    }
  }

  const items = localRecommendations(profile, documents)
  return delay(
    { items, nextAction: localNextAction(documents, items), source: 'local' as const },
    400,
  )
}

/**
 * Full catalogue with a verified eligibility result for each scheme. The scheme
 * list page keeps every entry, so "criteria not met" can still be filtered.
 */
export async function getRecommendations(
  profile: CitizenProfile,
  documents: DocumentType[],
): Promise<Recommendation[]> {
  if (IS_LIVE_API) {
    try {
      // The API evaluates the stored profile with the verified rules, so the
      // browser does not decide eligibility in live mode.
      const [schemes, results] = await Promise.all([
        apiRequest<Scheme[]>(API_ROUTES.schemes),
        apiRequest<EligibilityResult[]>(API_ROUTES.schemeRecommendations),
      ])
      const byId = new Map((schemes ?? []).map((scheme) => [scheme.id, scheme]))
      const items: Recommendation[] = []
      for (const result of results ?? []) {
        const scheme = byId.get(result.schemeId)
        if (scheme) items.push({ scheme, result })
      }
      if (items.length) {
        return items.sort((a, b) => {
          const byStatus = STATUS_WEIGHT[a.result.status] - STATUS_WEIGHT[b.result.status]
          if (byStatus !== 0) return byStatus
          return a.scheme.name.localeCompare(b.scheme.name)
        })
      }
    } catch {
      // Use the bundled catalogue and the local rules.
    }
  }
  return delay(localRecommendations(profile, documents), 400)
}

export { API_ROUTES }
