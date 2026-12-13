import { Citizen } from '../models/Citizen.js'
import { Conversation } from '../models/Conversation.js'
import { Scheme } from '../models/Scheme.js'
import { assessAll, assessScheme, documentReadiness, profileFacts } from '../services/eligibility.js'
import { explainWithModel } from '../services/llm.js'
import { asyncHandler } from '../utils/asyncHandler.js'
import { ok } from '../utils/response.js'
import { validateAssistantRequest } from '../validators/assistant.js'
import { uploadedDocTypes } from './schemes.js'

/** Removes 12-digit identity numbers and 6-digit codes before anything is stored. */
export function sanitize(text) {
  return String(text)
    .replace(/\b\d{12}\b/g, '[number hidden]')
    .replace(/\b\d{6}\b/g, '[code hidden]')
    .slice(0, 2000)
}

const TANGLISH_WORDS = /(enakku|enna|venum|thevai|aavanangal|kidaikkum|nilaimai|udhavi|thittam|puhar|sarkar|vilakkam|eppadi|yaaru|seri)/i

function detectLanguage(message, fallback) {
  if (/[\u0B80-\u0BFF]/.test(message)) return 'ta'
  if (TANGLISH_WORDS.test(message)) return 'tanglish'
  return fallback === 'ta' ? 'ta' : fallback === 'tanglish' ? 'tanglish' : 'en'
}

function detectIntent(message) {
  const text = message.toLowerCase()
  if (/(track|status|nilaimai|enna aachu|ennachu|update)/.test(text)) return 'track'
  if (/(document|certificate|aavanam|ஆவணம்|சான்றிதழ்)/.test(text)) return 'documents'
  if (/(pension|oyvudhiyam|ஓய்வூதியம்)/.test(text)) return 'pension'
  if (/(lpg|gas|cylinder|எரிவாயு|சிலிண்டர்)/.test(text)) return 'lpg'
  if (/(ration|rice|arisi|குடும்ப அட்டை|அரிசி)/.test(text)) return 'ration'
  if (/(garbage|waste|kuppai|குப்பை|pothole|road|sadak|street ?light|water leak|புகார்)/.test(text)) return 'civic'
  if (/(scheme|benefit|eligible|eligibility|thittam|udhavi|உதவி|திட்டம்|தகுதி|kidaikkum)/.test(text)) return 'eligibility'
  if (/(hi|hello|hey|vanakkam|வணக்கம்)/.test(text)) return 'greeting'
  return 'help'
}

const STATUS_TEXT = {
  en: { eligible: 'Potentially eligible', 'more-info': 'More information needed', 'not-met': 'Criteria not met' },
  ta: { eligible: 'சாத்தியமான தகுதி', 'more-info': 'மேலும் தகவல் தேவை', 'not-met': 'நிபந்தனைகள் பொருந்தவில்லை' },
  tanglish: { eligible: 'Thaguthi irukkalaam', 'more-info': 'Innum vivaram thevai', 'not-met': 'Nibandhanaigal serala' },
}

function schemeCard(scheme, result, lang) {
  const ta = lang !== 'en'
  return {
    id: `card-${scheme.id}`,
    type: 'scheme',
    title: ta ? scheme.nameTa || scheme.name : scheme.name,
    subtitle: scheme.benefitAmount,
    body: scheme.summary,
    status: result.status,
    meta: STATUS_TEXT[lang][result.status],
    actions: [
      { label: ta ? 'தகுதியைப் பார்க்க' : 'Check eligibility', to: `/app/schemes/${scheme.id}`, variant: 'primary' },
      { label: ta ? 'ஆவணங்கள்' : 'View documents', to: `/app/schemes/${scheme.id}#documents` },
    ],
  }
}

function suggestions(lang) {
  if (lang === 'ta') {
    return ['எனக்கு என்ன அரசு உதவிகள் கிடைக்கும்?', 'தேவையான ஆவணங்கள் என்ன?', 'விண்ணப்பிப்பது எப்படி?']
  }
  if (lang === 'tanglish') {
    return ['Enakku enna sarkar udhavi kidaikkum?', 'Enna aavanangal thevai?', 'Eppadi apply pannuvadhu?']
  }
  return ['What schemes am I eligible for?', 'Which documents are missing?', 'How do I apply?']
}

/** POST /api/assistant */
export const askAssistant = asyncHandler(async (req, res) => {
  const input = validateAssistantRequest(req.body)
  const message = sanitize(input.message)

  const citizen = req.account.citizenId ? await Citizen.findById(req.account.citizenId) : null
  const documents = await uploadedDocTypes(req.account.citizenId)
  const facts = profileFacts(citizen, documents)

  const schemes = await Scheme.find({ active: true }).sort({ name: 1 })
  const lang = detectLanguage(message, input.language)
  const intent = detectIntent(message)
  const results = assessAll(schemes, facts)
  const named = schemes.find(
    (scheme) =>
      message.toLowerCase().includes(scheme.name.toLowerCase()) ||
      (scheme.tags ?? []).some((tag) => tag.length > 3 && message.toLowerCase().includes(tag.toLowerCase())),
  )

  const cards = []
  const retrieved = []
  let reply = ''
  let usedScheme = null

  const eligible = results.filter((item) => item.result.status === 'eligible')
  const moreInfo = results.filter((item) => item.result.status === 'more-info')

  if (!citizen) {
    reply =
      lang === 'en'
        ? 'Complete your citizen profile first. Eligibility is calculated from your stored age, income, state, occupation and documents.'
        : lang === 'ta'
          ? 'முதலில் உங்கள் சுயவிவரத்தை முடிக்கவும். தகுதி உங்கள் வயது, வருமானம், மாநிலம் மற்றும் ஆவணங்களிலிருந்து கணக்கிடப்படுகிறது.'
          : 'Modhalla ungal profile-ai complete pannunga. Thaguthi ungal age, income, state, documents-la irundhu calculate aagum.'
    return res.json(
      ok('Profile needed.', {
        id: `msg-${Date.now()}`,
        reply,
        language: lang,
        intent: 'profile',
        cards: [{ id: 'card-profile', type: 'info', title: 'Complete your profile', body: reply, actions: [{ label: 'Open profile', to: '/app/profile', variant: 'primary' }] }],
        suggestions: suggestions(lang),
        source: 'grounded-rules',
      }),
    )
  }

  if (intent === 'eligibility' || intent === 'pension') {
    const pool = intent === 'pension' ? results.filter((item) => item.scheme.domain === 'Pension') : results
    const best = pool.filter((item) => item.result.status !== 'not-met').slice(0, 3)
    const chosen = best.length ? best : pool.slice(0, 2)
    cards.push(...chosen.map((item) => schemeCard(item.scheme, item.result, lang)))
    retrieved.push(...chosen)
    reply =
      lang === 'ta'
        ? `உங்கள் சேமிக்கப்பட்ட சுயவிவரத்தின்படி ${eligible.length} திட்டங்கள் ஆரம்பக்கட்ட தகுதியுடன் உள்ளன; ${moreInfo.length} திட்டங்களுக்கு மேலும் தகவல் தேவை. இது அரசு ஒப்புதல் அல்ல.`
        : lang === 'tanglish'
          ? `Ungal profile-padi ${eligible.length} scheme-ku initial thaguthi irukku; ${moreInfo.length} scheme-ku innum vivaram thevai. Idhu government approval illa.`
          : `Based on your stored profile, ${eligible.length} scheme${eligible.length === 1 ? '' : 's'} look potentially eligible and ${moreInfo.length} need more information. This is a preliminary match, not government approval.`
  } else if (intent === 'documents' || named) {
    usedScheme = named ?? (results.find((item) => item.result.status === 'eligible')?.scheme ?? schemes[0])
    const result = assessScheme(usedScheme, facts)
    const readiness = documentReadiness(usedScheme, facts)
    cards.push(schemeCard(usedScheme, result, lang))
    cards.push({
      id: 'card-docs',
      type: 'checklist',
      title: lang === 'ta' ? `${usedScheme.nameTa || usedScheme.name} — ஆவணப் பட்டியல்` : `${usedScheme.name} — document checklist`,
      subtitle: lang === 'en' ? 'Required for the application' : 'விண்ணப்பத்திற்கு தேவை',
      items: usedScheme.requiredDocuments.map((doc) => doc.replace(/-/g, ' ')),
      status: result.status,
      actions: [
        { label: 'Open Document Hub', to: '/app/documents', variant: 'primary' },
        { label: 'View scheme', to: `/app/schemes/${usedScheme.id}` },
      ],
    })
    retrieved.push({ scheme: usedScheme, result, readiness })
    reply =
      lang === 'ta'
        ? `${usedScheme.nameTa || usedScheme.name}: ${readiness.missing.length} ஆவணங்கள் இன்னும் தேவை. பதிவேற்றிய ஆவணங்கள் அதிகாரியின் சரிபார்ப்புக்குப் பிறகே "சரிபார்க்கப்பட்டது" ஆகும்.`
        : lang === 'tanglish'
          ? `${usedScheme.name}: ${readiness.missing.length} document innum thevai. Neenga upload panna document officer verify panna appuram dhaan "verified" aagum.`
          : `${usedScheme.name}: ${readiness.missing.length} document${readiness.missing.length === 1 ? '' : 's'} still needed. An uploaded document becomes "verified" only after an officer reviews it.`
  } else if (intent === 'greeting') {
    reply =
      lang === 'ta'
        ? 'வணக்கம்! திட்டங்கள், தகுதி, ஆவணங்கள் அல்லது சேவைகள் பற்றி கேளுங்கள்.'
        : lang === 'tanglish'
          ? 'Vanakkam! Scheme, thaguthi, documents illa services pathi kelunga.'
          : 'Hello! Ask me about schemes, eligibility, documents or services.'
    cards.push({
      id: 'card-start',
      type: 'info',
      title: lang === 'en' ? 'Where to start' : 'எங்கு தொடங்குவது',
      body: reply,
      actions: [{ label: 'See my schemes', to: '/app/schemes', variant: 'primary' }],
    })
  } else {
    reply =
      lang === 'ta'
        ? 'இந்தக் கேள்விக்கான தகவல் சரிபார்க்கப்பட்ட திட்டத் தரவில் இல்லை. திட்டங்கள், ஆவணங்கள் அல்லது சேவைகள் பற்றி கேட்கலாம். அதிகாரப்பூர்வ இணையதளத்திலும் சரிபார்க்கவும்.'
        : lang === 'tanglish'
          ? 'Indha kelvikku verified scheme data-la answer illa. Scheme, documents illa services pathi kelunga. Official website-layum check pannunga.'
          : 'I do not have verified information for that question. Ask about schemes, documents or services, and check the official source before applying.'
    cards.push({
      id: 'card-help',
      type: 'info',
      title: 'What I can answer',
      body: reply,
      actions: [{ label: 'Browse schemes', to: '/app/schemes', variant: 'primary' }],
    })
  }

  const context = retrieved.map((item) => ({
    name: item.scheme.name,
    summary: item.scheme.summary,
    benefit: item.scheme.benefit,
    benefitAmount: item.scheme.benefitAmount,
    requiredDocuments: item.scheme.requiredDocuments,
    applicationSteps: item.scheme.applicationSteps,
    officialSource: item.scheme.officialSource,
    lastVerified: item.scheme.lastVerified,
    eligibility: item.result,
    documentReadiness: item.readiness ?? null,
  }))

  const modelReply = await explainWithModel({ question: message, language: lang, context, facts })
  const source = modelReply ? 'live-ai' : 'grounded-rules'

  await Conversation.create({
    accountId: String(req.account._id),
    language: lang,
    intent,
    message,
    reply: sanitize(modelReply ?? reply),
    schemeIds: retrieved.map((item) => item.scheme.id),
    source,
  })

  res.json(
    ok('Assistant reply ready.', {
      id: `msg-${Date.now()}`,
      reply: modelReply ?? reply,
      language: lang,
      intent,
      cards,
      suggestions: suggestions(lang),
      source,
    }),
  )
})
