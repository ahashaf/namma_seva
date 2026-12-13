import test from 'node:test'
import assert from 'node:assert/strict'
import { assessAll, assessScheme, documentReadiness, profileFacts } from '../src/services/eligibility.js'
import { SCHEMES } from '../src/data/schemes.js'

/** Deterministic rules engine tests. No database is needed. */

const senior = {
  age: 64,
  gender: 'female',
  state: 'Tamil Nadu',
  district: 'Madurai',
  household: { incomeRange: 'below-1l', occupation: 'retired', householdSize: 3, circumstances: [] },
}

const student = {
  age: 19,
  gender: 'male',
  state: 'Tamil Nadu',
  district: 'Chennai',
  household: { incomeRange: '1l-2l', occupation: 'student', householdSize: 4, circumstances: [] },
}

const byId = (id) => SCHEMES.find((scheme) => scheme.id === id)

test('profile facts derive annual income from the stored band', () => {
  const facts = profileFacts(senior, ['aadhaar'])
  assert.equal(facts.annualIncome, 80000)
  assert.equal(facts.age, 64)
  assert.deepEqual(facts.documents, ['aadhaar'])
})

test('a senior citizen passes the age rule of the old-age pension', () => {
  const result = assessScheme(byId('nsap-old-age'), profileFacts(senior))
  assert.equal(result.met.includes('Age 60 years or above'), true)
  assert.equal(result.unmet.includes('Age 60 years or above'), false)
})

test('a young person fails the old-age pension on age', () => {
  const result = assessScheme(byId('nsap-old-age'), profileFacts(student))
  assert.equal(result.status, 'not-met')
  assert.ok(result.unmet.includes('Age 60 years or above'))
})

test('a state scheme fails outside Tamil Nadu', () => {
  const outsider = { ...senior, state: 'Kerala' }
  const result = assessScheme(byId('tn-old-age-pension'), profileFacts(outsider))
  assert.equal(result.status, 'not-met')
  assert.ok(result.unmet.includes('Resident of Tamil Nadu'))
})

test('missing income produces more-info, never eligible', () => {
  const unknown = { ...senior, household: { incomeRange: '', occupation: '', householdSize: 0, circumstances: [] } }
  const result = assessScheme(byId('nsap-old-age'), profileFacts(unknown))
  assert.equal(result.status, 'more-info')
  assert.ok(result.missingInfo.some((item) => /income/i.test(item)))
})

test('a required document that is not uploaded is reported as missing', () => {
  const result = assessScheme(byId('tn-community-scholarship'), profileFacts(student, ['aadhaar']))
  assert.equal(result.status, 'more-info')
  assert.ok(result.missingInfo.some((item) => /Community Certificate/i.test(item)))
})

test('recommendations are ordered eligible, more-info, not-met', () => {
  const results = assessAll(SCHEMES, profileFacts(senior, ['aadhaar', 'ration-card']))
  assert.equal(results.length, SCHEMES.length)
  const order = { eligible: 0, 'more-info': 1, 'not-met': 2 }
  for (let index = 1; index < results.length; index += 1) {
    assert.ok(order[results[index - 1].result.status] <= order[results[index].result.status])
  }
})

test('document readiness lists only the scheme documents that are missing', () => {
  const readiness = documentReadiness(byId('pm-jay'), profileFacts(senior, ['aadhaar']))
  assert.deepEqual(readiness.available, ['aadhaar'])
  assert.deepEqual(readiness.missing, ['ration-card'])
  assert.equal(readiness.progress, 50)
  assert.equal(readiness.nextSteps.length, 1)
})
