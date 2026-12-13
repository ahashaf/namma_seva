import { infer, isAiConfigured } from './ai.js'
import {
  assessCatalogue,
  listSchemes,
  shortlistSchemes,
  toAiProfile,
  toAiScheme,
} from './catalogue.js'
import { DOCUMENT_LABELS } from './eligibility.js'
import { parseAiJson, safeText, validateSchemeIds } from '../utils/aiText.js'

const CACHE_TTL_MS = 3 * 60 * 1000
const MAX_CACHE_ENTRIES = 200
const cache = new Map()

const NEXT_ACTION_INSTRUCTIONS = `You rank government schemes for one citizen.
Rules:
- Use ONLY the schemes in the input. Never invent schemes, eligibility rules, benefit amounts, official URLs or grievance statuses.
- The eligibility status in the input comes from verified rules. Do not change it.
- Explain in short, plain sentences why each shortlisted scheme fits or what is missing.
- Rank the best matches first.
- Reply in the same language and script the citizen used: English, Tamil (Tamil script) or Tanglish (Roman letters).
- Do not ask for or repeat Aadhaar numbers, phone numbers, passwords or document contents.
- Return ONLY JSON, no prose outside it:
{"rankedSchemeIds":["scheme-id"],"explanations":{"scheme-id":"one or two sentences"},"nextAction":{"title":"short action","description":"why it matters","schemeId":"scheme-id or null"}}`

function ruleBasedNextAction(citizen, ranked) {
  const documents = citizen.documents ?? []
  const top = ranked.find((item) => item.result.status !== 'not-met') ?? ranked[0]

  if (!top) {
    return {
      title: 'Complete your profile',
      description: 'Add household details so the eligibility checks can run.',
      to: '/app/profile',
    }
  }

  const missing = (top.scheme.requiredDocuments ?? []).filter((doc) => !documents.includes(doc))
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
      description: 'The preliminary check is positive. Read the application steps before you visit the office.',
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

function aiNextAction(value, allowedIds) {
  if (!value || typeof value !== 'object') return null
  const title = safeText(value.title, 100)
  const description = safeText(value.description, 240)
  if (!title || !description) return null
  const schemeId = typeof value.schemeId === 'string' && allowedIds.includes(value.schemeId)
    ? value.schemeId
    : null
  return {
    title,
    description,
    to: schemeId ? `/app/schemes/${schemeId}` : '/app/documents',
    ...(schemeId ? { schemeId } : {}),
  }
}

function cacheKey(citizen) {
  const stamp = citizen.updatedAt ? new Date(citizen.updatedAt).getTime() : ''
  return `${citizen._id}:${stamp}:${(citizen.documents ?? []).join(',')}`
}

/**
 * Personalised ranking for the dashboard. Verified rules decide the status; the
 * AI only orders the shortlist and writes the explanations. Any AI failure, a
 * missing endpoint or an invalid answer falls back to the rule-based order.
 */
export async function getRecommendationPlan(input) {
  // Works with a Mongoose document or a plain object.
  const citizen = typeof input?.toObject === 'function' ? input.toObject() : input
  const key = cacheKey(citizen)
  const cached = cache.get(key)
  if (cached && cached.expiresAt > Date.now()) return cached.value

  const schemes = await listSchemes()
  const assessed = assessCatalogue(schemes, citizen)
  const shortlist = shortlistSchemes(assessed)
  const allowedIds = shortlist.map((item) => item.scheme.id)

  let ranked = shortlist
  let explanations = {}
  let nextAction = ruleBasedNextAction(citizen, shortlist)
  let source = 'rule-based'

  if (isAiConfigured() && shortlist.length) {
    try {
      const output = await infer({
        instructions: NEXT_ACTION_INSTRUCTIONS,
        input: JSON.stringify({
          citizenProfile: toAiProfile(citizen),
          schemes: shortlist.map(toAiScheme),
        }),
      })
      const payload = parseAiJson(output)
      const ids = validateSchemeIds(payload?.rankedSchemeIds, allowedIds)
      if (payload && ids.length) {
        ranked = [
          ...ids.map((id) => shortlist.find((item) => item.scheme.id === id)),
          ...shortlist.filter((item) => !ids.includes(item.scheme.id)),
        ]
        explanations = payload.explanations && typeof payload.explanations === 'object'
          ? payload.explanations
          : {}
        nextAction = aiNextAction(payload.nextAction, allowedIds) ?? nextAction
        source = 'ai'
      } else {
        console.warn(
          `[recommendations] fallback reason=${payload ? 'empty-shortlist' : 'invalid-json'}`,
        )
      }
    } catch (error) {
      const reason = error?.code === 'timeout' ? 'timeout' : error?.code === 'disabled' ? 'disabled' : 'network'
      console.warn(`[recommendations] fallback reason=${reason} ${error.message}`)
    }
  }

  const value = {
    source,
    generatedAt: new Date().toISOString(),
    items: ranked.map((item, index) => ({
      schemeId: item.scheme.id,
      rank: index + 1,
      status: item.result.status,
      met: item.result.met,
      unmet: item.result.unmet,
      missingInfo: item.result.missingInfo,
      explanation: safeText(explanations[item.scheme.id], 400) || item.result.explanation,
    })),
    nextAction,
  }

  // Only cache AI-backed plans, so an unavailable model is retried next time.
  if (source === 'ai') {
    if (cache.size >= MAX_CACHE_ENTRIES) cache.delete(cache.keys().next().value)
    cache.set(key, { value, expiresAt: Date.now() + CACHE_TTL_MS })
  }

  return value
}

export function clearRecommendationCache() {
  cache.clear()
}

export const ASSISTANT_SYSTEM_INSTRUCTIONS = `You are the Namma Seva assistant for an Indian civic services app.
Rules:
- Use ONLY the schemes, documents and grievances in the input. Never invent schemes, eligibility requirements, benefit amounts, official URLs or grievance statuses.
- The eligibility status in the input comes from verified rules. Explain it; never override it.
- If the input does not contain the answer, say so plainly and suggest the relevant app page.
- The detectedDomains field lists the welfare areas the question is about. Use only schemes from those areas and never offer a scheme from another area.
- If the schemes list is empty, say the scheme catalogue has no matching scheme. Do not name any scheme.
- If the question is vague, ask one short clarifying question instead of guessing.
- Reply in the same language and script the citizen used: English, Tamil (Tamil script) or Tanglish (Roman letters).
- Do not ask for or repeat Aadhaar numbers, phone numbers, passwords or document contents.
- Keep the reply under 120 words. Use short paragraphs or a hyphen list. No HTML and no URLs.
- Return ONLY JSON, no prose outside it:
{"reply":"Markdown text","language":"en|ta|tanglish","intent":"short-label","rankedSchemeIds":["scheme-id"],"explanations":{"scheme-id":"one sentence"},"suggestions":["short follow-up question"]}`
