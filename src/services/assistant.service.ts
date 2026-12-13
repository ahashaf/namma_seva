import { assessScheme, INCOME_LABELS } from '../lib/eligibility'
import { delay } from '../lib/mock-client'
import { EMPTY_CITIZEN } from '../mocks/citizen'
import { GRIEVANCE_STATUS_LABELS } from '../mocks/grievances'
import { SCHEMES } from '../mocks/schemes'
import type {
  AssistantCard,
  AssistantRequest,
  AssistantResponse,
  EligibilityResult,
  Grievance,
  Scheme,
} from '../types'
import { API_ROUTES, IS_LIVE_API } from '../lib/api-config'
import { apiRequest } from '../lib/http'

/**
 * POST /api/assistant
 *
 * Mock intent-based assistant. All language understanding lives here, not in
 * components, so a real model can replace `getAssistantReply` later. The
 * response contract (reply + structured cards + suggestions) stays the same.
 */

type Intent =
  | 'greeting'
  | 'eligibility'
  | 'scheme-detail'
  | 'documents'
  | 'civic'
  | 'track'
  | 'lpg'
  | 'ration'
  | 'pension'
  | 'help'

const STATUS_COPY = {
  eligible: { en: 'Potentially eligible', ta: 'சாத்தியமான தகுதி' },
  'more-info': { en: 'More information needed', ta: 'மேலும் தகவல் தேவை' },
  'not-met': { en: 'Criteria not met', ta: 'நிபந்தனைகள் பொருந்தவில்லை' },
} as const

function containsTamil(text: string) {
  return /[\u0B80-\u0BFF]/.test(text)
}

function detectIntent(message: string): { intent: Intent; scheme?: Scheme } {
  const text = message.toLowerCase()
  const scheme = SCHEMES.find(
    (item) =>
      text.includes(item.name.toLowerCase()) ||
      item.tags.some((tag) => text.includes(tag.toLowerCase())) ||
      text.includes(item.id),
  )

  if (/(track|status|complaint status|புகார் நிலை|enna aachu|ennachu|nilaimai|update)/.test(text) && !/(report|புகார் பதிவு)/.test(text))
    return { intent: 'track' }
  if (/(garbage|waste|trash|kuppai|குப்பை|pothole|road damage|sadak|theru|street ?light|water leak|pipe leak|puhar|புகார்|complaint)/.test(text))
    return { intent: 'civic' }
  if (/(lpg|gas|cylinder|refill|எரிவாயு|சிலிண்டர்)/.test(text)) return { intent: 'lpg' }
  if (/(ration|rice|pongal|arisi|குடும்ப அட்டை|அரிசி|ரேஷன்)/.test(text)) return { intent: 'ration' }
  if (/(document|certificate|aavanam|ஆவணம்|சான்றிதழ்|சான்று)/.test(text)) return { intent: 'documents', scheme }
  if (/(pension|oyvudhiyam|ஓய்வூதியம்)/.test(text)) return { intent: 'pension' }
  if (/(scheme|benefit|eligible|eligibility|entitlement|thittam|udhavi|venum|உதவி|திட்டம்|தகுதி|kidaikkum|sarkar)/.test(text))
    return { intent: 'eligibility', scheme }
  if (/(hi|hello|hey|vanakkam|வணக்கம்)/.test(text)) return { intent: 'greeting' }
  if (scheme) return { intent: 'scheme-detail', scheme }
  return { intent: 'help' }
}

function schemeCard(scheme: Scheme, result: EligibilityResult, ta: boolean): AssistantCard {
  return {
    id: `card-${scheme.id}`,
    type: 'scheme',
    title: ta ? scheme.nameTa : scheme.name,
    subtitle: scheme.benefitAmount,
    body: scheme.summary,
    status: result.status,
    meta: ta ? STATUS_COPY[result.status].ta : STATUS_COPY[result.status].en,
    actions: [
      { label: ta ? 'தகுதியைப் பார்க்க' : 'Check eligibility', to: `/app/schemes/${scheme.id}`, variant: 'primary' },
      { label: ta ? 'ஆவணங்கள்' : 'View documents', to: `/app/schemes/${scheme.id}#documents` },
    ],
  }
}

function grievanceCard(grievance: Grievance, ta: boolean): AssistantCard {
  return {
    id: `card-${grievance.id}`,
    type: 'grievance',
    title: grievance.title,
    subtitle: `${grievance.reference} · ${grievance.location.ward}`,
    body: grievance.description.slice(0, 150) + (grievance.description.length > 150 ? '…' : ''),
    status: grievance.status,
    meta: GRIEVANCE_STATUS_LABELS[grievance.status],
    actions: [{ label: ta ? 'புகாரைப் பார்க்க' : 'Track request', to: '/app/activity', variant: 'primary' }],
  }
}

function baseSuggestions(ta: boolean): string[] {
  return ta
    ? ['எனக்கு என்ன அரசு உதவிகள் கிடைக்கும்?', 'தேவையான ஆவணங்கள் என்ன?', 'என் புகார் நிலை என்ன?']
    : ['What schemes can I apply for?', 'Which documents do I still need?', 'Track my complaint status']
}

async function getLocalAssistantReply(request: AssistantRequest): Promise<AssistantResponse> {
  const profile = request.profile ?? EMPTY_CITIZEN
  const ta = request.language === 'ta' || containsTamil(request.message)
  const { intent, scheme } = detectIntent(request.message)
  const cards: AssistantCard[] = []
  let reply = ''

  const recommendations = SCHEMES.map((item) => ({
    scheme: item,
    result: assessScheme(item, profile, request.documentTypes),
  }))
  const eligible = recommendations.filter((item) => item.result.status === 'eligible')
  const moreInfo = recommendations.filter((item) => item.result.status === 'more-info')

  switch (intent) {
    case 'eligibility': {
      const best = [...eligible, ...moreInfo].slice(0, 3)
      cards.push(...best.map((item) => schemeCard(item.scheme, item.result, ta)))
      reply = ta
        ? `${profile.name.split(' ')[0]}, உங்கள் சுயவிவரத்தின்படி ${eligible.length} திட்டங்களுக்கு ஆரம்பக்கட்ட தகுதி இருக்கலாம். இது அரசு ஒப்புதல் அல்ல — விண்ணப்பிக்கும் முன் ஆவணங்களைச் சரிபார்க்கவும்.`
        : `${profile.name.split(' ')[0]}, based on your profile, ${eligible.length} scheme${
            eligible.length === 1 ? '' : 's'
          } look${eligible.length === 1 ? 's' : ''} potentially eligible and ${moreInfo.length} need${
            moreInfo.length === 1 ? 's' : ''
          } more information. This is a preliminary check, not government approval.`
      break
    }
    case 'scheme-detail': {
      if (scheme) {
        const result = assessScheme(scheme, profile, request.documentTypes)
        cards.push(schemeCard(scheme, result, ta))
        reply = ta
          ? `${scheme.nameTa}: ${STATUS_COPY[result.status].ta}. ${scheme.benefit}.`
          : `${scheme.name}: ${STATUS_COPY[result.status].en.toLowerCase()}. ${scheme.benefit}`
      }
      break
    }
    case 'documents': {
      const target = scheme ?? SCHEMES[0]
      const result = assessScheme(target, profile, request.documentTypes)
      const missingDocs = target.requiredDocuments.filter(
        (doc) => !request.documentTypes.includes(doc),
      )
      cards.push({
        id: 'card-docs',
        type: 'checklist',
        title: ta ? `${target.nameTa} — ஆவணப் பட்டியல்` : `${target.name} — document checklist`,
        subtitle: ta ? 'தேவையான ஆவணங்கள்' : 'Required for the application',
        items: target.requiredDocuments.map((doc) => doc.replace(/-/g, ' ')),
        status: result.status,
        actions: [
          { label: ta ? 'ஆவணக் களஞ்சியம்' : 'Open Document Hub', to: '/app/documents', variant: 'primary' },
          { label: ta ? 'திட்டத்தைப் பார்க்க' : 'View scheme', to: `/app/schemes/${target.id}` },
        ],
      })
      reply = ta
        ? missingDocs.length
          ? `${target.nameTa}க்கு இன்னும் ${missingDocs.length} ஆவணங்கள் தேவை. ஆவணக் களஞ்சியத்தில் சேர்க்கலாம்.`
          : `${target.nameTa}க்கு தேவையான ஆவணங்கள் அனைத்தும் உங்களிடம் உள்ளன.`
        : missingDocs.length
          ? `${target.name} needs ${missingDocs.length} more document${missingDocs.length > 1 ? 's' : ''}. You can add them in the Document Hub.`
          : `You have all the documents listed for ${target.name}.`
      break
    }
    case 'civic': {
      const identityMatch = /(garbage|waste|kuppai|குப்பை)/.test(request.message.toLowerCase())
        ? 'garbage'
        : /(pothole|road|சாலை)/.test(request.message.toLowerCase())
          ? 'road'
          : /(light|விளக்கு)/.test(request.message.toLowerCase())
            ? 'streetlight'
            : 'water'
      cards.push({
        id: 'card-civic',
        type: 'grievance',
        title: ta ? 'சிவிக் புகாரைப் பதிவு செய்யுங்கள்' : 'Report this civic issue',
        subtitle: ta ? 'புகைப்படம் + இடம் + விவரம்' : 'Photo + location + description',
        body: ta
          ? 'படத்தைப் பதிவேற்றி, இடத்தை உறுதிப்படுத்தி, விவரங்களைச் சரிபார்த்து அனுப்பவும். நகராட்சி புகார் எண் உடனே கிடைக்கும்.'
          : 'Add a photo, confirm the location and review the details. You will get a complaint reference right away and can track the status.',
        actions: [
          {
            label: ta ? 'புகார் பதிவு செய்' : 'Report issue',
            to: `/app/civic?category=${identityMatch}`,
            variant: 'primary',
          },
          { label: ta ? 'என் புகார்கள்' : 'My complaints', to: '/app/activity' },
        ],
      })
      reply = ta
        ? 'இந்தப் புகாரை Civic Lens மூலம் பதிவு செய்யலாம். புகைப்படம் மற்றும் இடம் சேர்த்து அனுப்பினால் வார்டு அலுவலகம் விரைவாகப் பார்க்கும்.'
        : 'You can report this through Civic Lens. Add a photo and confirm the location so the ward team can act faster. You can also attach an image here first.'
      break
    }
    case 'track': {
      const own = request.grievances?.slice(0, 2) ?? []
      if (own.length) {
        cards.push(...own.map((grievance) => grievanceCard(grievance, ta)))
        const active = own.filter((item) => item.status !== 'resolved').length
        reply = ta
          ? `உங்களிடம் ${own.length} புகார்கள் உள்ளன. ${active} புகார் இன்னும் செயலில் உள்ளது. நிலையை My Activity பக்கத்தில் பார்க்கலாம்.`
          : `You have ${own.length} complaints in your account. ${active} still need action. Open My Activity to see the full timeline.`
      } else {
        reply = ta ? 'இப்போது செயலில் புகார் இல்லை.' : 'You have no active complaints in your account.'
        cards.push({
          id: 'card-no-grievance',
          type: 'info',
          title: ta ? 'புகார் இல்லை' : 'No complaints yet',
          body: ta ? 'ஒரு சிவிக் பிரச்சினையைப் பதிவு செய்யலாம்.' : 'You can report a civic issue in a few steps.',
          actions: [{ label: ta ? 'புகார் பதிவு செய்' : 'Report an issue', to: '/app/civic', variant: 'primary' }],
        })
      }
      break
    }
    case 'lpg': {
      const last = profile.household.circumstances.includes('no-lpg-connection')
      cards.push({
        id: 'card-lpg',
        type: 'service',
        title: ta ? 'எரிவாயு உருளை முன்பதிவு' : 'LPG cylinder booking',
        subtitle: ta ? 'டெமோ இணைப்பு' : 'Connection details',
        body: last
          ? ta
            ? 'உங்கள் சுயவிவரத்தில் இணைப்பு இல்லை. PM Ujjwala திட்டத்தைப் பார்க்கவும்.'
            : 'Your profile says there is no LPG connection. PM Ujjwala may be a better first step.'
          : ta
            ? 'உங்கள் அடுத்த ரீஃபில் தேவைக்கு முன்பே முன்பதிவு செய்யலாம்.'
            : 'You can book the next refill before the estimated date. The distributor will confirm delivery.',
        actions: [
          { label: ta ? 'முன்பதிவு செய்' : 'Book a cylinder', to: '/app/services?tab=lpg', variant: 'primary' },
          { label: ta ? 'உஜ்வலா திட்டம்' : 'Check Ujjwala', to: '/app/schemes/pm-ujjwala' },
        ],
      })
      reply = ta
        ? 'எரிவாயு முன்பதிவை Everyday Services பக்கத்தில் செய்யலாம். பதிவு செய்தபின் நிலையை My Activity பக்கத்தில் பார்க்கலாம்.'
        : 'You can start a refill booking in Everyday Services. You will get a reference you can track in My Activity.'
      break
    }
    case 'ration': {
      cards.push({
        id: 'card-ration',
        type: 'reminder',
        title: ta ? 'ரேஷன் பொருள் தயார்' : 'Ration entitlement is ready',
        subtitle: ta ? 'நவம்பர் 2026' : 'November 2026',
        body: ta
          ? 'அரிசி 20 கி.கி, சர்க்கரை 1 கி.கி. 4 நாட்களில் நினைவூட்டல் உள்ளது.'
          : 'Rice 20 kg, sugar 1 kg and other items are ready at the fair price shop. A reminder is set for this week.',
        items: ta
          ? ['அரிசி — 20 கி.கி', 'சர்க்கரை — 1 கி.கி', 'பருப்பு — 2 கி.கி']
          : ['Rice — 20 kg', 'Sugar — 1 kg', 'Toor dal — 2 kg'],
        actions: [
          { label: ta ? 'ரேஷன் விவரங்கள்' : 'View ration details', to: '/app/services?tab=ration', variant: 'primary' },
          { label: ta ? 'சிக்கலைப் புகார் செய்' : 'Report an issue', to: '/app/services?tab=ration' },
        ],
      })
      reply = ta
        ? 'உங்கள் ரேஷன் பொருள் தயாராக உள்ளது. விவரங்களைக் கடையில் உறுதிப்படுத்துங்கள்.'
        : 'Your ration entitlement is marked ready for collection. Confirm the quantities at the shop.'
      break
    }
    case 'pension': {
      const pensionSchemes = recommendations.filter((item) => item.scheme.domain === 'Pension')
      cards.push(...pensionSchemes.map((item) => schemeCard(item.scheme, item.result, ta)))
      reply = ta
        ? 'ஓய்வூதிய திட்டங்களுக்கு வயது மற்றும் வருமானம் முக்கியம். உங்கள் சுயவிவரத்தில் வயது 60க்கு குறைவாக இருந்தால், தகுதி பொருந்தாது.'
        : 'Pension schemes depend mainly on age and income. If the age in your profile is below 60, the preliminary check will show criteria not met.'
      break
    }
    case 'greeting': {
      reply = ta
        ? `வணக்கம் ${profile.name.split(' ')[0]}! நான் நம்ம சேவா உதவியாளர். திட்டங்கள், ஆவணங்கள், புகார்கள் பற்றி கேளுங்கள்.`
        : `Hello ${profile.name.split(' ')[0]}! I'm the Namma Seva assistant. Ask me about schemes, documents, grievances or household services.`
      break
    }
    case 'help':
    default: {
      reply = ta
        ? 'எனக்கு இது புரிந்தது போல் தெரியவில்லை. திட்டங்கள், ஆவணங்கள், ரேஷன், எரிவாயு அல்லது சிவிக் புகார் பற்றி கேட்கலாம்.'
        : "I'm not sure I understood that. Try a question about schemes, documents, ration, LPG or a civic issue."
      break
    }
  }

  if (intent === 'eligibility' && cards.length === 0) {
    reply = ta ? 'தகுதி விவரங்களுக்கு உங்கள் சுயவிவரத்தை நிரப்பவும்.' : 'Complete your profile to see eligibility results.'
  }

  return delay(
    {
      id: `msg-${Date.now()}`,
      reply,
      language: ta ? 'ta' : 'en',
      intent,
      cards,
      suggestions: baseSuggestions(ta),
      source: 'mock-intent-engine',
    },
    900,
  )
}

/**
 * Ask Namma Seva. In live mode the authenticated API answers from the citizen's
 * stored profile, the MongoDB scheme catalogue and the verified eligibility
 * rules, with the external AI for ranking and explanation. If the API or the
 * model is unavailable, the existing rule-based engine answers instead.
 */
export async function getAssistantReply(request: AssistantRequest): Promise<AssistantResponse> {
  if (IS_LIVE_API) {
    try {
      const answer = await apiRequest<AssistantResponse>(API_ROUTES.assistant, {
        method: 'POST',
        body: {
          message: request.message,
          language: request.language,
          documentTypes: request.documentTypes,
        },
        timeoutMs: 30_000,
      })
      if (answer?.reply && Array.isArray(answer.cards)) return answer
    } catch {
      // Fall through to the rule-based engine.
    }
  }
  return getLocalAssistantReply(request)
}

export const ASSISTANT_ENDPOINT = API_ROUTES.assistant
export { INCOME_LABELS }
