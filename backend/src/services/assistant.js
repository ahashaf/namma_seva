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
import {
  classifyQuery,
  declaredOccupation,
  detectIntent,
  detectMessageLanguage,
  DOMAIN_LABELS,
} from './query.js'
import { parseAiJson, redactSensitive, safeText, validateSchemeIds } from '../utils/aiText.js'

export { detectIntent }

const LANGUAGES = ['en', 'ta', 'tanglish']
const TAMIL_SCRIPT = /[\u0B80-\u0BFF]/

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

const VAGUE_QUESTION = {
  en: 'To narrow this down, which group are you in: farmer, student, senior citizen, or a household looking for health, housing or cooking gas support?',
  ta: 'இதைத் தெளிவாக்க, நீங்கள் எந்தப் பிரிவு? விவசாயி, மாணவர், முதியவர், அல்லது மருத்துவம், வீடு, சமையல் எரிவாயு உதவி தேவைப்படும் குடும்பமா?',
  tanglish:
    'Idhai clear panna, neenga endha group? Vivasayi, student, senior citizen, illa health, veedu, gas help thevaippadum family-a?',
}

/** Question intents that show scheme cards. */
const WELFARE_INTENTS = new Set([
  'eligibility',
  'general',
  'scheme',
  'agriculture',
  'scholarship',
  'pension',
  'health',
  'housing',
  'energy',
  'employment',
  'welfare',
])

function copy(language, en, ta, tanglish) {
  if (language === 'ta') return ta
  if (language === 'tanglish') return tanglish ?? en
  return en
}

function domainLabel(domain, language) {
  const entry = DOMAIN_LABELS[domain]
  if (!entry) return String(domain ?? '').toLowerCase()
  return entry[language === 'ta' ? 'ta' : language === 'tanglish' ? 'tanglish' : 'en']
}

export function chooseLanguage(requested, profileLanguage, message) {
  // A clear language in the question wins over the stored preference, so a
  // Tanglish or Tamil question is answered in the same language.
  const detected = detectMessageLanguage(message)
  if (detected) return detected
  if (LANGUAGES.includes(requested)) return requested
  if (LANGUAGES.includes(profileLanguage)) return profileLanguage
  return 'en'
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

/** True when the profile holds at least one fact the rules can use. */
function hasUsefulFacts(citizen) {
  const household = citizen?.household ?? {}
  return Boolean(
    Number(citizen?.age) ||
      household.incomeRange ||
      household.occupation ||
      Number(household.householdSize),
  )
}

/** Every scheme in the detected domain failed the verified rules. */
function noMatchLine(shortlist, query, language) {
  const domain = domainLabel(query?.domains?.[0] ?? 'Welfare', language)
  const top = shortlist[0]
  const reason = top?.result?.unmet?.[0] ?? top?.result?.missingInfo?.[0] ?? ''
  const count = shortlist.length
  return copy(
    language,
    `The catalogue has ${count} ${domain} scheme${
      count === 1 ? '' : 's'
    }, but your stored profile does not meet ${
      reason ? `this criterion: ${reason}` : 'the listed criteria'
    }. This is a preliminary check, not an approval.`,
    `பட்டியலில் ${count} ${domain} திட்டம் உள்ளது, ஆனால் சேமிக்கப்பட்ட சுயவிவரம் ${
      reason ? `"${reason}" நிபந்தனையை` : 'நிபந்தனைகளை'
    } பூர்த்தி செய்யவில்லை. இது அரசு ஒப்புதல் அல்ல.`,
    `Catalogue-la ${count} ${domain} scheme irukku, aana ungal profile-la ${
      reason ? `"${reason}" condition` : 'conditions'
    } match aagala. Idhu government approval illa.`,
  )
}

/** The detected domain has no scheme in the catalogue. Do not pad with others. */
function noCatalogueLine(domains, language) {
  const labels = domains.map((domain) => domainLabel(domain, language)).join(', ')
  return copy(
    language,
    `The scheme catalogue has no ${labels} schemes yet, so I will not show unrelated schemes. Ask me about farming, pensions, health, education, housing or cooking gas support.`,
    `திட்டப் பட்டியலில் ${labels} தொடர்பான திட்டங்கள் இன்னும் இல்லை, எனவே தொடர்பில்லாத திட்டங்களைக் காட்ட மாட்டேன். விவசாயம், ஓய்வூதியம், மருத்துவம், கல்வி, வீடு அல்லது எரிவாயு உதவி பற்றி கேளுங்கள்.`,
    `Catalogue-la ${labels} scheme innum illa, so related illatha schemes-a naan kaatta maaten. Vivasayam, pension, health, kalvi, veedu illa gas help pathi kelunga.`,
  )
}

function insufficientLine(language) {
  return copy(
    language,
    'There is not enough profile information to run the eligibility checks yet. Add your age, income and occupation on the profile page.',
    'தகுதியைச் சரிபார்க்க போதுமான சுயவிவரத் தகவல் இல்லை. சுயவிவரப் பக்கத்தில் வயது, வருமானம், தொழில் ஆகியவற்றைச் சேர்க்கவும்.',
    'Eligibility check panna profile-la podhumana details illa. Profile page-la age, income, occupation add pannunga.',
  )
}

/**
 * One short question when the answer depends on missing information. This is
 * text only: the eligibility status is still decided by the verified rules.
 */
function clarificationFor({ message, query, profile, shortlist, language }) {
  if (!query?.welfare) return ''

  const occupation = profile?.household?.occupation ?? ''
  const declared = declaredOccupation(message)
  if (declared && occupation && declared !== occupation) {
    return copy(
      language,
      `Your profile lists your occupation as ${occupation}. Update it to ${declared} on the profile page and ask again so the ${declared} rules can run.`,
      `உங்கள் சுயவிவரத்தில் தொழில் "${occupation}" என்று உள்ளது. சுயவிவரப் பக்கத்தில் அதை "${declared}" என்று மாற்றி மீண்டும் கேளுங்கள்.`,
      `Ungal profile-la occupation "${occupation}" nu irukku. Profile page-la adha "${declared}" nu maathi thirumba kelunga.`,
    )
  }

  if (query.vague) return VAGUE_QUESTION[language] ?? VAGUE_QUESTION.en

  const missing = shortlist.flatMap((item) => item.result.missingInfo).filter(Boolean)[0]
  const noPositive = shortlist.every((item) => item.result.status !== 'eligible')
  if (missing && noPositive) {
    const field = String(missing).split(' — ')[0].toLowerCase()
    return copy(
      language,
      `Add your ${field} on the profile page so the eligibility check is complete.`,
      `தகுதிச் சரிபார்ப்பு முழுமையாக, சுயவிவரப் பக்கத்தில் உங்கள் ${field} விவரத்தைச் சேர்க்கவும்.`,
      `Eligibility check complete aaga, profile page-la ungal ${field} details add pannunga.`,
    )
  }
  return ''
}

function fallbackAnswer({ shortlist, intent, language, grievances, citizen, query, message }) {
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
  } else if (shortlist.length && !(query?.vague && !hasUsefulFacts(citizen))) {
    cards.push(...shortlist.slice(0, 3).map((item) => schemeCard(item, language)))
    const eligible = shortlist.filter((item) => item.result.status === 'eligible').length
    const moreInfo = shortlist.filter((item) => item.result.status === 'more-info').length
    reply = !eligible && !moreInfo ? noMatchLine(shortlist, query, language) : countLine(shortlist, language)
  } else if (query?.domains?.length) {
    reply = noCatalogueLine(query.domains, language)
  } else {
    reply = insufficientLine(language)
  }

  const clarification = intent === 'track' ? '' : clarificationFor({
    message,
    query,
    profile: citizen,
    shortlist,
    language,
  })
  if (clarification && !reply.includes(clarification)) reply = `${reply}\n\n${clarification}`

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
  if (WELFARE_INTENTS.has(intent)) {
    return ranked.slice(0, 3).map((item) => schemeCard(item, language, explanations[item.scheme.id]))
  }
  return []
}

/** The one place a fallback reason is written down, for server logs. */
function logFallback(reason, message, error) {
  const question = String(message ?? '').slice(0, 80).replace(/\s+/g, ' ')
  const detail = error?.code ? ` code=${error.code}` : ''
  console.warn(`[assistant] fallback reason=${reason}${detail} question="${question}"`)
}

/**
 * AI answer with a deterministic fallback. The reply is returned as text and is
 * rendered as Markdown on the client; scheme cards are always built from the
 * database records and the verified rule results, never from model output.
 *
 * The question decides the scheme domain: a farming question is shortlisted
 * from farming schemes only. A domain with no catalogue entry gets an honest
 * "no schemes yet" answer, never unrelated schemes.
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
  const query = classifyQuery(message)
  const assessed = assessCatalogue(catalogue, profile)
  const shortlist = shortlistSchemes(assessed, { domains: query.domains })
  const answerLanguage = chooseLanguage(language, profile.language, message)

  const respond = (reason, error) => {
    logFallback(reason, message, error)
    return fallbackAnswer({
      shortlist,
      intent: query.intent,
      language: answerLanguage,
      grievances,
      citizen: profile,
      query,
      message,
    })
  }

  if (!isAiConfigured()) return respond('disabled')

  // A vague benefit question still gets a model answer built from the profile.
  // A domain question with no matching schemes does not: the catalogue gap is
  // explained instead of sending an empty list to the model.
  const vagueWelfare = query.welfare && query.domains.length === 0
  if (!shortlist.length && !vagueWelfare) return respond('empty-shortlist')

  let payload = null
  try {
    const output = await infer({
      instructions: ASSISTANT_SYSTEM_INSTRUCTIONS,
      input: JSON.stringify({
        preferredLanguage: answerLanguage,
        detectedDomains: query.domains,
        questionType: query.intent,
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
    const reason =
      error?.code === 'timeout' ? 'timeout' : error?.code === 'disabled' ? 'disabled' : 'network'
    return respond(reason, error)
  }

  if (!payload) return respond('invalid-json')
  const reply = safeText(payload.reply, 4000)
  if (!reply) return respond('missing-reply')

  // A Tamil question must get a Tamil answer; anything else is a fallback, not
  // a reply in the wrong script.
  const detectedLanguage = detectMessageLanguage(message)
  if (answerLanguage === 'ta' && !TAMIL_SCRIPT.test(reply)) return respond('language-mismatch')

  const allowedIds = shortlist.map((item) => item.scheme.id)
  const rankedIds = validateSchemeIds(payload.rankedSchemeIds, allowedIds)
  const ranked = rankedIds.length
    ? rankedIds.map((id) => shortlist.find((item) => item.scheme.id === id))
    : shortlist
  const explanations =
    payload.explanations && typeof payload.explanations === 'object' ? payload.explanations : {}
  const aiLanguage = detectedLanguage ?? (LANGUAGES.includes(payload.language) ? payload.language : answerLanguage)
  const payloadIntent = /^[a-z-]{2,40}$/.test(String(payload.intent ?? '')) ? payload.intent : ''
  // The local intent decides the cards when a domain is known, so a stray model
  // label cannot replace farming cards with health cards.
  const aiIntent = query.domains.length
    ? query.intent
    : payloadIntent && (WELFARE_INTENTS.has(payloadIntent) || ['track', 'documents', 'civic'].includes(payloadIntent))
      ? payloadIntent
      : query.intent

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
