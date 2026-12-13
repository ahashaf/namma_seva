import test from 'node:test'
import assert from 'node:assert/strict'
import { assessScheme } from '../src/services/eligibility.js'
import { parseAiJson, redactSensitive, safeText, validateSchemeIds } from '../src/utils/aiText.js'

/**
 * AI feature tests. No network and no database: the inference endpoint is
 * disabled here, so the rule-based fallback runs against the bundled catalogue.
 */

const CITIZEN = {
  age: 34,
  gender: 'female',
  state: 'Tamil Nadu',
  district: 'Madurai',
  language: 'ta',
  household: {
    incomeRange: '1l-2l',
    occupation: 'homemaker',
    householdSize: 4,
    circumstances: ['no-lpg-connection'],
  },
  documents: ['aadhaar', 'ration-card', 'bank-passbook'],
}

const UJJWALA = {
  id: 'pm-ujjwala',
  name: 'PM Ujjwala Yojana 2.0',
  rules: [
    { id: 'g', field: 'gender', operator: 'eq', value: 'female', label: 'Applicant is a woman' },
    { id: 'a', field: 'age', operator: 'gte', value: 18, label: 'Age 18 or above' },
    { id: 'i', field: 'income', operator: 'lte', value: 200000, label: 'Income below 2 lakh' },
  ],
}

test('verified rules produce an eligible result for a matching profile', () => {
  const result = assessScheme(UJJWALA, CITIZEN, CITIZEN.documents)
  assert.equal(result.status, 'eligible')
  assert.equal(result.unmet.length, 0)
})

test('verified rules report missing information instead of guessing', () => {
  const result = assessScheme(UJJWALA, { ...CITIZEN, age: '' }, CITIZEN.documents)
  assert.equal(result.status, 'more-info')
  assert.ok(result.missingInfo.some((item) => item.startsWith('Age')))
})

test('AI JSON is parsed with or without a code fence', () => {
  const plain = parseAiJson('{"reply":"hello","rankedSchemeIds":["pm-ujjwala"]}')
  assert.equal(plain.reply, 'hello')

  const fenced = parseAiJson('```json\n{"reply":"vanakkam"}\n```')
  assert.equal(fenced.reply, 'vanakkam')
  assert.equal(parseAiJson('not json'), null)
})

test('scheme ids returned by the model are checked against the catalogue', () => {
  const ids = validateSchemeIds(
    ['pm-ujjwala', 'invented-scheme', 'pm-ujjwala', 42],
    ['pm-ujjwala', 'pm-kisan'],
  )
  assert.deepEqual(ids, ['pm-ujjwala'])
})

test('identity numbers are removed before text leaves for the model', () => {
  const text = redactSensitive('My Aadhaar is 1234 5678 9012 and my number is 9876543210.')
  assert.ok(!/\d{4}\s?\d{4}\s?\d{4}/.test(text))
  assert.ok(!/9876543210/.test(text))
  assert.match(text, /\[redacted\]/)
})

test('model text cannot carry URLs into the interface', () => {
  const text = safeText('Apply at https://invented.example/path today.')
  assert.ok(!text.includes('https://'))
  assert.ok(text.includes('Apply at'))
})

test('recommendations fall back to verified rules when AI is disabled', async () => {
  process.env.AI_ENABLED = 'false'
  const { getRecommendationPlan } = await import('../src/services/recommendations.js')

  const plan = await getRecommendationPlan({ _id: 'test-citizen', ...CITIZEN })

  assert.equal(plan.source, 'rule-based')
  assert.ok(plan.items.length > 0)
  assert.ok(plan.items.every((item) => ['eligible', 'more-info', 'not-met'].includes(item.status)))
  assert.ok(plan.nextAction?.to.startsWith('/app/'))
})
