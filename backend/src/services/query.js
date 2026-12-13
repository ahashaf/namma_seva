/**
 * Multilingual query understanding for Ask Namma Seva.
 *
 * A farming question must be answered with farming schemes, not with whatever
 * the stored profile happens to match. This module maps English, Tamil and
 * Tanglish words to the scheme domains in the catalogue, to a question intent
 * and to the language the citizen actually used. It is deterministic: no model
 * call and no network.
 */

export const DOMAIN_KEYWORDS = {
  Agriculture: [
    'farmer',
    'farmers',
    'farming',
    'farm',
    'agriculture',
    'agricultural',
    'crop',
    'crops',
    'cultivation',
    'cultivator',
    'kisan',
    'ryot',
    'paddy',
    'harvest',
    'tractor',
    'vivasayi',
    'vivasayam',
    'uzhavar',
    'payir',
    'nilam',
    'விவசாய',
    'உழவ',
    'நிலம்',
    'பயிர்',
  ],
  Education: [
    'scholarship',
    'scholarships',
    'education',
    'educational',
    'student',
    'students',
    'college',
    'school',
    'schools',
    'tuition',
    'hostel',
    'study',
    'studies',
    'exam',
    'exams',
    'kalvi',
    'padipu',
    'padikkuren',
    'padikkura',
    'padikkanum',
    'மாணவ',
    'கல்வி',
    'பள்ளி',
    'கல்லூரி',
    'படிப்பு',
    'உதவித்தொகை',
  ],
  Pension: [
    'pension',
    'pensions',
    'retired',
    'retirement',
    'widow',
    'old age',
    'senior citizen',
    'senior citizens',
    'oyvudhiyam',
    'mudhiyor',
    'முதியோ',
    'ஓய்வூதிய',
    'வயதான',
  ],
  Health: [
    'health',
    'healthcare',
    'hospital',
    'hospitals',
    'medical',
    'medicine',
    'medicines',
    'treatment',
    'insurance',
    'ayushman',
    'cmchis',
    'doctor',
    'doctors',
    'surgery',
    'illness',
    'disease',
    'maruthuvam',
    'sigichai',
    'மருத்துவ',
    'உடல்நல',
    'காப்பீட',
    'சிகிச்சை',
  ],
  Housing: [
    'house',
    'houses',
    'housing',
    'awas',
    'pucca',
    'roof',
    'veedu',
    'veetla',
    'kudiyiruppu',
    'வீட்டுவசதி',
    'வீடு',
    'குடியிருப்பு',
  ],
  Energy: [
    'lpg',
    'gas',
    'cylinder',
    'cylinders',
    'stove',
    'ujjwala',
    'refill',
    'எரிவாயு',
    'சிலிண்டர்',
    'உஜ்வாலா',
  ],
  Employment: [
    'job',
    'jobs',
    'employment',
    'unemployed',
    'unemployment',
    'wages',
    'labour',
    'labor',
    'worker',
    'workers',
    'mgnrega',
    'velai',
    'வேலை',
    'தொழிலாள',
    'வேலையில்லா',
  ],
}

/** Human labels used in the fallback reply, one per supported language. */
export const DOMAIN_LABELS = {
  Agriculture: { en: 'agriculture', ta: 'விவசாயம்', tanglish: 'vivasayam' },
  Education: { en: 'education', ta: 'கல்வி', tanglish: 'kalvi' },
  Pension: { en: 'pension', ta: 'ஓய்வூதியம்', tanglish: 'pension' },
  Health: { en: 'health', ta: 'மருத்துவம்', tanglish: 'maruthuvam' },
  Housing: { en: 'housing', ta: 'வீட்டுவசதி', tanglish: 'veettu vasathi' },
  Energy: { en: 'cooking gas', ta: 'எரிவாயு', tanglish: 'gas' },
  Employment: { en: 'employment', ta: 'வேலைவாய்ப்பு', tanglish: 'velai' },
  Welfare: { en: 'welfare', ta: 'நலத்திட்டம்', tanglish: 'welfare' },
}

const WELFARE_KEYWORDS = [
  'subsidy',
  'subsidies',
  'subsidised',
  'grant',
  'grants',
  'welfare',
  'benefit',
  'benefits',
  'financial help',
  'financial assistance',
  'financial aid',
  'government help',
  'govt help',
  'entitlement',
  'entitlements',
  'allowance',
  'allowances',
  'scheme',
  'schemes',
  'maniyam',
  'udhavi',
  'thittam',
  'sarkar',
  'உதவி',
  'மானிய',
  'திட்டம்',
  'நலத்திட்ட',
  'உதவித்தொகை',
]

const INTENT_BY_DOMAIN = {
  Agriculture: 'agriculture',
  Education: 'scholarship',
  Pension: 'pension',
  Health: 'health',
  Housing: 'housing',
  Energy: 'energy',
  Employment: 'employment',
}

/** Questions that the assistant already handles without a scheme search. */
const NON_SCHEME_INTENTS = new Set(['track', 'documents', 'civic', 'ration'])

const TAMIL_SCRIPT = /[\u0B80-\u0BFF]/

export function hasTamilScript(text) {
  return TAMIL_SCRIPT.test(String(text ?? ''))
}

/** Whole-word match, so "house" does not match "household". */
function hasWord(text, word) {
  const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`, 'i').test(text)
}

function hasAny(text, words) {
  return words.some((word) => (TAMIL_SCRIPT.test(word) ? text.includes(word) : hasWord(text, word)))
}

/** The scheme domains a question is about, in catalogue order. */
export function detectDomains(message) {
  const text = String(message ?? '').toLowerCase()
  return Object.keys(DOMAIN_KEYWORDS).filter((domain) => hasAny(text, DOMAIN_KEYWORDS[domain]))
}

/** True for any question about a benefit, not only a named domain. */
export function isWelfareQuery(message) {
  const text = String(message ?? '').toLowerCase()
  return hasAny(text, WELFARE_KEYWORDS) || detectDomains(message).length > 0
}

export function detectIntent(message) {
  const text = String(message ?? '').toLowerCase()
  if (/(track|status|nilaimai|புகார் நிலை)/.test(text) && !/(report|பதிவு)/.test(text)) return 'track'
  if (/(document|certificate|aavanam|ஆவணம்|சான்றிதழ்|சான்று)/.test(text)) return 'documents'
  if (/(garbage|waste|kuppai|குப்பை|pothole|streetlight|water leak|complaint|புகார்)/.test(text))
    return 'civic'
  if (/(ration|rice|arisi|ரேஷன்|அரிசி|குடும்ப அட்டை)/.test(text)) return 'ration'

  const [domain] = detectDomains(message)
  if (domain) return INTENT_BY_DOMAIN[domain]
  if (isWelfareQuery(message)) return 'eligibility'
  return 'general'
}

const TANGLISH_STRONG = [
  'enakku',
  'ennakku',
  'ungalukku',
  'unakku',
  'kidaikkum',
  'kidaikum',
  'irukku',
  'irukkum',
  'venum',
  'vendum',
  'thevai',
  'thaevai',
  'pannunga',
  'pannuven',
  'sollunga',
  'thittam',
  'udhavi',
  'udavi',
  'aavanam',
  'aavanangal',
  'puhar',
  'nilaimai',
  'vivasayi',
  'vivasayam',
  'uzhavar',
  'oyvudhiyam',
  'maruthuvam',
  'sigichai',
  'kudiyiruppu',
  'maniyam',
  'vanakkam',
  'naan',
  'enoda',
  'evlo',
  'evvalavu',
  'epdi',
  'eppadi',
  'romba',
]

const TANGLISH_WEAK = [
  'enna',
  'yenna',
  'sarkar',
  'kalvi',
  'padipu',
  'veedu',
  'nilam',
  'payir',
  'mudhiyor',
  'namma',
  'konjam',
  'yaaru',
  'unga',
  'ungal',
]

/**
 * The language the message is written in, or null when the text carries no
 * clear signal (plain English, for example). Tamil script wins outright; two
 * Tanglish words, or one strong Tanglish word, mark the rest as Tanglish.
 */
export function detectMessageLanguage(message) {
  const text = String(message ?? '')
  if (TAMIL_SCRIPT.test(text)) return 'ta'

  const lower = text.toLowerCase()
  const strong = TANGLISH_STRONG.filter((word) => hasWord(lower, word)).length
  const weak = TANGLISH_WEAK.filter((word) => hasWord(lower, word)).length
  if (strong >= 1 || weak >= 2) return 'tanglish'
  return null
}

/** An occupation the message states about the citizen ("I am a farmer"). */
export function declaredOccupation(message) {
  const text = String(message ?? '').toLowerCase()
  if (
    hasAny(text, ['farmer', 'farmers', 'farming', 'vivasayi', 'vivasayam', 'uzhavar', 'விவசாயி', 'உழவர்'])
  ) {
    return 'farmer'
  }
  if (hasAny(text, ['student', 'students', 'padikkuren', 'padikkura', 'மாணவி', 'மாணவன்'])) {
    return 'student'
  }
  return ''
}

/**
 * What the question is about. `domains` is a hard filter for the scheme
 * shortlist; `welfare` marks any benefit question; `vague` marks a benefit
 * question with no domain, which needs a clarifying question or the profile.
 */
export function classifyQuery(message) {
  const intent = detectIntent(message)
  const domains = detectDomains(message)
  const welfare = isWelfareQuery(message) || (!NON_SCHEME_INTENTS.has(intent) && intent !== 'general')
  return {
    intent,
    domains,
    welfare,
    vague: welfare && domains.length === 0,
  }
}
