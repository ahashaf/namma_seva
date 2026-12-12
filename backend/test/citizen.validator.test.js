import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ApiError } from '../src/utils/ApiError.js'
import { validateCitizen } from '../src/validators/citizen.js'

const valid = () => ({
  name: '  Kavitha Raman ',
  phone: '+91 98765 43210',
  age: 34,
  gender: 'female',
  state: 'Tamil Nadu',
  district: 'Madurai',
  language: 'ta',
  household: { incomeRange: 'below-1l', occupation: 'homemaker', householdSize: 4, circumstances: ['bpl-card', 'bpl-card'] },
  documents: ['aadhaar'],
  consent: { dataUseAccepted: true, analyticsOptIn: false, shareWithOfficer: true },
  accessibility: { largeText: true },
  notificationPrefs: {},
  demo: true, // must be ignored
  _id: 'x', // must be ignored
  $where: 'evil', // must be ignored
})

const errorsOf = (fn) => {
  try {
    fn()
  } catch (error) {
    assert.ok(error instanceof ApiError)
    assert.equal(error.statusCode, 400)
    return Object.fromEntries(error.errors.map((item) => [item.field, item.message]))
  }
  assert.fail('expected a validation error')
}

test('valid profile is cleaned: trimmed, phone normalised to a string, unknown keys dropped', () => {
  const out = validateCitizen(valid())
  assert.equal(out.name, 'Kavitha Raman')
  assert.equal(out.phone, '9876543210')
  assert.equal(typeof out.phone, 'string')
  assert.deepEqual(out.household.circumstances, ['bpl-card']) // de-duplicated
  assert.equal(out.accessibility.voiceReadAloud, true) // default applied
  assert.equal(out.accessibility.largeText, true)
  assert.equal(out.notificationPrefs.grievances, true)
  assert.equal('demo' in out, false)
  assert.equal('_id' in out, false)
  assert.equal('$where' in out, false)
})

test('reports every problem at once', () => {
  const errors = errorsOf(() => validateCitizen({ name: 'A', phone: '123', age: 0, gender: 'x', state: 'Mars', district: '', consent: { dataUseAccepted: false } }))
  for (const field of ['name', 'phone', 'age', 'gender', 'state', 'district', 'consent.dataUseAccepted']) {
    assert.ok(errors[field], `missing error for ${field}`)
  }
})

test('phone as a number is rejected (phones are strings)', () => {
  const errors = errorsOf(() => validateCitizen({ ...valid(), phone: 9876543210 }))
  assert.ok(errors.phone)
})

test('NoSQL operator objects are rejected, not passed through', () => {
  const errors = errorsOf(() => validateCitizen({ ...valid(), phone: { $ne: '' }, name: { $gt: '' } }))
  assert.ok(errors.phone)
  assert.ok(errors.name)
})

test('age must be an integer within 1-120, not a numeric string', () => {
  assert.ok(errorsOf(() => validateCitizen({ ...valid(), age: '34' })).age)
  assert.ok(errorsOf(() => validateCitizen({ ...valid(), age: 34.5 })).age)
  assert.ok(errorsOf(() => validateCitizen({ ...valid(), age: 121 })).age)
})

test('consent is mandatory on create', () => {
  const body = valid()
  delete body.consent
  assert.ok(errorsOf(() => validateCitizen(body))['consent.dataUseAccepted'])
})

test('non-object body is rejected', () => {
  for (const body of [null, 'x', [], 5]) {
    assert.throws(() => validateCitizen(body), (e) => e instanceof ApiError && e.statusCode === 400)
  }
})

test('partial (PATCH) validates only the keys that were sent', () => {
  assert.deepEqual(validateCitizen({ district: 'Salem' }, { partial: true }), { district: 'Salem' })
  assert.ok(errorsOf(() => validateCitizen({ phone: 'bad' }, { partial: true })).phone)
  assert.deepEqual(validateCitizen({}, { partial: true }), {})
})
