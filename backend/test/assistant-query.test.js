import test from 'node:test'
import assert from 'node:assert/strict'

/**
 * Query understanding and rule-based fallback tests. No network and no
 * database: the AI is disabled here, so the assistant uses the bundled
 * catalogue and the verified eligibility rules.
 */

process.env.AI_ENABLED = 'false'
process.env.ADAPTION_INFERENCE_URL = ''
process.env.AI_API_KEY = ''

const { askAssistant } = await import('../src/services/assistant.js')
const { classifyQuery, detectIntent, detectMessageLanguage } = await import(
  '../src/services/query.js'
)

const HOMEMAKER = {
  _id: 'test-homemaker',
  age: 34,
  gender: 'female',
  state: 'Tamil Nadu',
  district: 'Madurai',
  language: 'en',
  household: {
    incomeRange: '1l-2l',
    occupation: 'homemaker',
    householdSize: 4,
    circumstances: ['no-lpg-connection'],
  },
  documents: ['aadhaar', 'ration-card', 'bank-passbook'],
}

const STUDENT = {
  _id: 'test-student',
  age: 19,
  gender: 'male',
  state: 'Tamil Nadu',
  district: 'Coimbatore',
  language: 'en',
  household: { incomeRange: '1l-2l', occupation: 'student', householdSize: 4, circumstances: [] },
  documents: ['aadhaar', 'ration-card', 'bank-passbook'],
}

const FARMER = {
  _id: 'test-farmer',
  age: 41,
  gender: 'male',
  state: 'Tamil Nadu',
  district: 'Thanjavur',
  language: 'ta',
  household: {
    incomeRange: '1l-2l',
    occupation: 'farmer',
    householdSize: 5,
    circumstances: ['farm-land'],
  },
  documents: ['aadhaar', 'land-records', 'bank-passbook'],
}

function captureWarnings() {
  const lines = []
  const original = console.warn
  console.warn = (...args) => lines.push(args.join(' '))
  return {
    lines,
    restore: () => {
      console.warn = original
    },
  }
}

test('a farming and subsidy question is detected as agriculture, not general', () => {
  const query = classifyQuery('I am a farmer, what subsidies do I get?')
  assert.equal(query.intent, 'agriculture')
  assert.deepEqual(query.domains, ['Agriculture'])
  assert.equal(query.welfare, true)
  assert.equal(query.vague, false)
})

test('detailed and vague questions in English map to the right domains', () => {
  assert.equal(detectIntent('Which scholarship can a college student apply for?'), 'scholarship')
  assert.deepEqual(classifyQuery('My father needs an old age pension').domains, ['Pension'])
  assert.deepEqual(classifyQuery('I need help with hospital treatment').domains, ['Health'])
  assert.deepEqual(classifyQuery('Is there help to build a house?').domains, ['Housing'])

  const vague = classifyQuery('What benefits can I get?')
  assert.equal(vague.welfare, true)
  assert.equal(vague.vague, true)
  assert.deepEqual(vague.domains, [])
})

test('Tamil questions are detected by script, domain and language', () => {
  const message = 'நான் விவசாயி, எனக்கு என்ன மானியம் கிடைக்கும்?'
  const query = classifyQuery(message)
  assert.equal(query.intent, 'agriculture')
  assert.deepEqual(query.domains, ['Agriculture'])
  assert.equal(detectMessageLanguage(message), 'ta')
})

test('Tanglish questions are detected as Tanglish, not English', () => {
  assert.equal(detectMessageLanguage('Naan vivasayi. Enakku enna subsidy kidaikkum?'), 'tanglish')
  assert.equal(detectMessageLanguage('Enakku pension venum, epdi apply pannunga?'), 'tanglish')
  assert.equal(detectMessageLanguage('My household income is low'), null)
  assert.deepEqual(classifyQuery('Naan vivasayi, enakku enna udhavi kidaikkum?').domains, [
    'Agriculture',
  ])
})

test('a farming question shows farming schemes only, never education or health', async () => {
  const warnings = captureWarnings()
  try {
    const answer = await askAssistant({
      citizen: HOMEMAKER,
      message: 'I am a farmer, what subsidies do I get?',
      language: 'en',
    })

    assert.equal(answer.source, 'rule-based')
    assert.equal(answer.intent, 'agriculture')
    assert.deepEqual(
      [...new Set(answer.cards.map((card) => card.id))],
      ['card-pm-kisan'],
    )
    assert.ok(warnings.lines.some((line) => line.includes('fallback reason=disabled')))
    // The profile says homemaker, so the reply asks for the profile to be fixed.
    assert.match(answer.reply, /profile/i)
  } finally {
    warnings.restore()
  }
})

test('an eligible farmer sees the farming scheme with a positive status', async () => {
  const answer = await askAssistant({
    citizen: FARMER,
    message: 'Which farming schemes can I get?',
    language: 'en',
  })

  assert.equal(answer.source, 'rule-based')
  assert.equal(answer.cards[0]?.id, 'card-pm-kisan')
  assert.equal(answer.cards[0]?.status, 'eligible')
  assert.match(answer.reply, /potentially eligible/i)
})

test('a Tamil farming question is answered in Tamil with a Tamil card', async () => {
  const answer = await askAssistant({
    citizen: FARMER,
    message: 'நான் விவசாயி, எனக்கு என்ன மானியம் கிடைக்கும்?',
    language: 'en',
  })

  assert.equal(answer.language, 'ta')
  assert.equal(answer.cards[0]?.id, 'card-pm-kisan')
  assert.match(answer.reply, /[\u0B80-\u0BFF]/)
})

test('a Tanglish farming question keeps Tanglish and farming schemes', async () => {
  const answer = await askAssistant({
    citizen: HOMEMAKER,
    message: 'Naan vivasayi. Enakku enna subsidy kidaikkum?',
    language: 'en',
  })

  assert.equal(answer.language, 'tanglish')
  assert.equal(answer.source, 'rule-based')
  assert.deepEqual(
    [...new Set(answer.cards.map((card) => card.id))],
    ['card-pm-kisan'],
  )
})

test('a detailed student question shows only education schemes', async () => {
  const answer = await askAssistant({
    citizen: STUDENT,
    message: 'I am a college student. Which scholarships can I apply for?',
    language: 'en',
  })

  const ids = answer.cards.map((card) => card.id.replace(/^card-/, ''))
  assert.ok(ids.includes('post-matric-scholarship'))
  assert.ok(ids.every((id) => ['post-matric-scholarship', 'tn-community-scholarship'].includes(id)))
  assert.equal(answer.source, 'rule-based')
})

test('a domain with no scheme explains the gap instead of showing unrelated schemes', async () => {
  const answer = await askAssistant({
    citizen: HOMEMAKER,
    message: 'I need a job. Is there any employment support?',
    language: 'en',
  })

  assert.equal(answer.intent, 'employment')
  assert.equal(answer.cards.length, 0)
  assert.match(answer.reply, /no employment schemes/i)
  assert.doesNotMatch(answer.reply, /PM Ujjwala|Ayushman|scholarship/i)
})

test('a vague question with an empty profile asks a clarifying question', async () => {
  const answer = await askAssistant({
    citizen: { language: 'en', household: {}, documents: [] },
    message: 'What benefits can I get?',
    language: 'en',
  })

  assert.equal(answer.cards.length, 0)
  assert.match(answer.reply, /which group are you in/i)
  assert.ok(answer.suggestions.length > 0)
})
