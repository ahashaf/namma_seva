import { infer, isAiConfigured } from './ai.js'
import {
  assessCatalogue,
  listSchemes,
  shortlistSchemes,
  toAiProfile,
  toAiScheme,
} from './catalogue.js'
import { DOCUMENT_LABELS } from './eligibility.js'
import { ASSISTANT_SYSTEM_INSTRUCTIONS } from './recommendations.js'
import { parseAiJson, redactSensitive, safeText, validateSchemeIds } from '../utils/aiText.js'

const LANGUAGES = ['en', 'ta', 'tanglish']

const STATUS_COPY = {
  eligible: { en: 'Potentially eligible', ta: 'சாத்தியமான தகுதி' },
  'more-info': { en: 'More information needed', ta: 'மேலும் தகவல் தேவை' },
  'not-met': { en: 'Criteria not met', ta: 'நிபந்தனைகள் பொருந்தவில்லை' },
}

const GRIEVANCE_STATUS_COPY = {
  submitted: { en: 'Submitted', ta: 'சமர்ப்பிக்கப்பட்டது' },
  'under-review': { en: 'Under review', ta: 'பரிசீலனையில்' },
  assigned: { en: 'Assigned', ta: 'ஒதுக்கப்பட்டது' },
  'in-progress': { en: 'In progress', ta: 'செயலில்' },
  resolved: { en: 'Resolved', ta: 'தீர்க்கப்பட்டது' },
}

const DEFAULT_SUGGESTIONS = {
  en: ['What schemes can I apply for?', 'Which documents do I still need?', 'Track my complaint status'],
  ta: ['எனக்கு என்ன அரசு உதவிகள் கிடைக்கும்?', 'தேவையான ஆவணங்கள் என்ன?', 'என் புகார் நிலை என்ன?'],
  tanglish: [
    'Enakku enna sarkar udhavi kidaikkum?',
    'Enna aavanangal thevai?',
    'En puhar nilaimai enna?',
  ],
}

export function chooseLanguage(requested, profileLanguage, message) {
  if (/[\u0B80-\u0BFF]/.test(message ?? '')) return 'ta'
  if (LANGUAGES.includes(requested)) return requested
  if (LANGUAGES.includes(profileLanguage)) return profileLanguage
  return 'en'
}

export function detectIntent(message) {
  const text = (message ?? '').toLowerCase()
  if (/(track|status|nilaimai|புகார் நிலை)/.test(text) && !/(report|பதிவு)/.test(text)) return 'track'
  if (/(document|certificate|aavanam|ஆவணம்|சான்றிதழ்|சான்று)/.test(text)) return 'documents'
  if (/(scheme|benefit|eligib|entitlement|thittam|udhavi|venum|திட்டம்|தகுதி|உதவி)/.test(text))
    return 'eligibility'
  if (/(garbage|waste|kuppai|குப்பை|pothole|streetlight|water leak|complaint|புகார்)/.test(text))
    return 'civic'
  if (/(lpg|gas|cylinder|எரிவாயு|சிலிண்டர்)/.test(text)) return 'lpg'
  if (/(ration|rice|arisi|ரேஷன்|அரிசி|குடும்ப அட்டை)/.test(text)) return 'ration'
  return 'general'
}

function schemeCard(item, language, explanation) {
  const { scheme, result } = item
  const ta = language === 'ta'
  return {
    id: `card-${scheme.id}`,
    type: 'scheme',
    title: ta ? scheme.nameTa : scheme.name,
    subtitle: scheme.benefitAmount ?? scheme.benefit,
    body: safeText(explanation, 400) || result.explanation,
    status: result.status,
    meta: (STATUS_COPY[result.status] ?? STATUS_COPY['more-info'])[ta ? 'ta' : 'en'],
    actions: [
      {
        label: ta ? 'தகுதியைப் பார்க்க' : 'Check eligibility',
        to: `/app/schemes/${scheme.id}`,
        variant: 'primary',
      },
      { label: ta ? 'ஆவணங்கள்' : 'View documents', to: `/app/schemes/${scheme.id}#documents` },
    ],
  }
}

function checklistCard(item, language) {
  const { scheme } = item
  const ta = language === 'ta'
  return {
    id: `card-docs-${scheme.id}`,
    type: 'checklist',
    title: ta ? `${scheme.nameTa} — ஆவணப் பட்டியல்` : `${scheme.name} — document checklist`,
    subtitle: ta ? 'தேவையான ஆவணங்கள்' : 'Required for the application',
    items: (scheme.requiredDocuments ?? []).map((doc) => (DOCUMENT_LABELS[doc] ?? doc).toLowerCase()),
    actions: [
      { label: ta ? 'ஆவணக் களஞ்சியம்' : 'Open Document Hub', to: '/app/documents', variant: 'primary' },
      { label: ta ? 'திட்டத்தைப் பார்க்க' : 'View scheme', to: `/app/schemes/${scheme.id}` },
    ],
  }
}

function grievanceCard(grievance, language) {
  const ta = language === 'ta'
  const status = GRIEVANCE_STATUS_COPY[grievance.status] ?? GRIEVANCE_STATUS_COPY.submitted
  return {
    id: `card-${String(grievance._id ?? grievance.id)}`,
    type: 'grievance',
    title: grievance.title,
    subtitle: `${grievance.reference} · ${grievance.location?.ward ?? ''}`.replace(/ · $/, ''),
    body: safeText(grievance.description, 150),
    status: grievance.status,
    meta: ta ? status.ta : status.en,
    actions: [{ label: ta ? 'புகாரைப் பார்க்க' : 'Track request', to: '/app/activity', variant: 'primary' }],
  }
}

function suggestionsFrom(value, language) {
  const list = Array.isArray(value)
    ? value
        .filter((item) => typeof item === 'string')
        .map((item) => safeText(item, 90))
        .filter(Boolean)
        .slice(0, 4)
    : []
  return list.length ? list : DEFAULT_SUGGESTIONS[language]
}

function countLine(shortlist, language) {
  const eligible = shortlist.filter((item) => item.result.status === 'eligible').length
  const moreInfo = shortlist.filter((item) => item.result.status === 'more-info').length
  if (language === 'ta') {
    return `உங்கள் சுயவிவரத்தின்படி ${eligible} திட்டங்களுக்கு ஆரம்பக்கட்ட தகுதி இருக்கலாம். இது அரசு ஒப்புதல் அல்ல — விண்ணப்பிக்கும் முன் ஆவணங்களைச் சரிபார்க்கவும்.`
  }
  if (language === 'tanglish') {
    return `Ungal profile-padi ${eligible} scheme-ku initial eligibility irukkalaam. Idhu government approval illa — apply pannum mun aavanangalai check pannunga.`
  }
  return `Based on your profile, ${eligible} scheme${
    eligible === 1 ? '' : 's'
  } look potentially eligible and ${moreInfo} need more information. This is a preliminary check, not government approval.`
}

function fallbackAnswer({ shortlist, intent, language, grievances, citizen }) {
  const ta = language === 'ta'
  const cards = []
  let reply = ''

  if (intent === 'track') {
    const own = grievances.slice(0, 2)
    if (own.length) {
      cards.push(...own.map((item) => grievanceCard(item, language)))
      const active = grievances.filter((item) => item.status !== 'resolved').length
      reply = ta
        ? `உங்களிடம் ${grievances.length} புகார்கள் உள்ளன. ${active} புகார் இன்னும் செயலில் உள்ளது. நிலையை My Activity பக்கத்தில் பார்க்கலாம்.`
        : `You have ${grievances.length} complaints in your account. ${active} still need action. Open My Activity to see the full timeline.`
    } else {
      reply = ta ? 'இப்போது செயலில் புகார் இல்லை.' : 'You have no active complaints in your account.'
    }
  } else if (intent === 'documents' && shortlist.length) {
    const top = shortlist[0]
    cards.push(checklistCard(top, language))
    const missing = (top.scheme.requiredDocuments ?? []).filter(
      (doc) => !(citizen.documents ?? []).includes(doc),
    )
    reply =
      ta
        ? missing.length
          ? `${top.scheme.nameTa}க்கு இன்னும் ${missing.length} ஆவணங்கள் தேவை. ஆவணக் களஞ்சியத்தில் சேர்க்கலாம்.`
          : `${top.scheme.nameTa}க்கு தேவையான ஆவணங்கள் அனைத்தும் உள்ளன.`
        : missing.length
          ? `${top.scheme.name} needs ${missing.length} more document${missing.length > 1 ? 's' : ''}. You can add them in the Document Hub.`
          : `You have all the documents listed for ${top.scheme.name}.`
  } else if (shortlist.length) {
    const best = shortlist.slice(0, 3)
    cards.push(...best.map((item) => schemeCard(item, language)))
    reply = countLine(shortlist, language)
  } else {
    reply = ta
      ? 'உங்கள் சுயவிவரத்தில் தகுதியைச் சரிபார்க்க போதுமான தகவல் இல்லை. சுயவிவரப் பக்கத்தில் விவரங்களைச் சேர்க்கவும்.'
      : 'There is not enough profile information to run the eligibility checks yet. Add your details on the profile page.'
  }

  return {
    id: `msg-${Date.now()}`,
    reply,
    language,
    intent,
    cards,
    suggestions: DEFAULT_SUGGESTIONS[language],
    source: 'rule-based',
  }
}

function cardsFor(intent, ranked, language, grievances, explanations) {
  if (intent === 'track') return grievances.slice(0, 2).map((item) => grievanceCard(item, language))
  if (intent === 'documents' && ranked.length) return [checklistCard(ranked[0], language)]
  if (['eligibility', 'general'].includes(intent) || intent === 'scheme') {
    return ranked.slice(0, 3).map((item) => schemeCard(item, language, explanations[item.scheme.id]))
  }
  return []
}

/**
 * AI answer with a deterministic fallback. The reply is returned as text and is
 * rendered as Markdown on the client; scheme cards are always built from the
 * database records and the verified rule results, never from model output.
 */
export async function askAssistant({ citizen, message, language, documentTypes, grievances = [] }) {
  const catalogue = await listSchemes()
  // Works with a Mongoose document or a plain object, so the household details
  // reach the rules engine whichever the caller passes.
  const plain = typeof citizen?.toObject === 'function' ? citizen.toObject() : citizen
  const profile = {
    ...plain,
    documents: documentTypes?.length ? documentTypes : plain.documents ?? [],
  }
  const assessed = assessCatalogue(catalogue, profile)
  const shortlist = shortlistSchemes(assessed)
  const answerLanguage = chooseLanguage(language, profile.language, message)
  const intent = detectIntent(message)

  if (!isAiConfigured() || !shortlist.length) {
    return fallbackAnswer({ shortlist, intent, language: answerLanguage, grievances, citizen: profile })
  }

  let payload = null
  try {
    const output = await infer({
      instructions: ASSISTANT_SYSTEM_INSTRUCTIONS,
      input: JSON.stringify({
        preferredLanguage: answerLanguage,
        citizenProfile: toAiProfile(profile),
        availableDocuments: profile.documents,
        schemes: shortlist.map(toAiScheme),
        grievances: grievances.slice(0, 3).map((item) => ({
          reference: item.reference,
          category: item.category,
          status: item.status,
          updatedAt: item.updatedAt,
        })),
        question: redactSensitive(message),
      }),
    })
    payload = parseAiJson(output)
  } catch (error) {
    console.warn(`[assistant] ${error.message}`)
  }

  const reply = safeText(payload?.reply, 4000)
  if (!payload || !reply) {
    return fallbackAnswer({ shortlist, intent, language: answerLanguage, grievances, citizen: profile })
  }

  const allowedIds = shortlist.map((item) => item.scheme.id)
  const rankedIds = validateSchemeIds(payload.rankedSchemeIds, allowedIds)
  const ranked = rankedIds.length
    ? rankedIds.map((id) => shortlist.find((item) => item.scheme.id === id))
    : shortlist
  const explanations =
    payload.explanations && typeof payload.explanations === 'object' ? payload.explanations : {}
  const aiLanguage = LANGUAGES.includes(payload.language) ? payload.language : answerLanguage
  const aiIntent = /^[a-z-]{2,40}$/.test(String(payload.intent ?? '')) ? payload.intent : intent

  return {
    id: `msg-${Date.now()}`,
    reply,
    language: aiLanguage,
    intent: aiIntent,
    cards: cardsFor(aiIntent, ranked, aiLanguage, grievances, explanations),
    suggestions: suggestionsFrom(payload.suggestions, aiLanguage),
    source: 'live-ai',
  }
}
