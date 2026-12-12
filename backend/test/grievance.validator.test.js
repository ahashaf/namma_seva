import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ApiError } from '../src/utils/ApiError.js'
import {
  validateGrievanceCreate,
  validateGrievanceQuery,
  validateStatusUpdate,
} from '../src/validators/grievance.js'
import { validateLpgBooking, validateRationIssue } from '../src/validators/serviceRequest.js'

const analysis = {
  detectedCondition: 'Garbage accumulation',
  confidence: 0.91,
  suggestedCategory: 'garbage',
  suggestedDepartment: 'Sanitation — municipal ward team',
  summary: 'Uncollected waste.',
  severity: 'medium',
  limitations: 'Not verified.',
}
const valid = () => ({
  citizenId: '64b7f0c2a1b2c3d4e5f60718',
  citizenName: 'Kavitha Raman',
  category: 'garbage',
  title: 'Garbage accumulation on the street',
  description: 'Issue: garbage has not been collected for four days.',
  location: { address: '3rd Cross Street', ward: 'Ward 12', city: 'Madurai', district: 'Madurai', lat: 9.9252, lng: 78.1198 },
  photoUrl: '/images/civic-garbage.jpg',
  photoLabel: 'sample.jpg',
  analysis,
  priority: 'medium',
  clientRequestId: 'grv-abc123def',
})
const errorsOf = (fn) => {
  try {
    fn()
  } catch (error) {
    assert.ok(error instanceof ApiError)
    return Object.fromEntries(error.errors.map((item) => [item.field, item.message]))
  }
  assert.fail('expected a validation error')
}

test('valid complaint passes', () => {
  const out = validateGrievanceCreate(valid())
  assert.equal(out.category, 'garbage')
  assert.equal(out.location.ward, 'Ward 12')
  assert.equal(out.clientRequestId, 'grv-abc123def')
})

test('demo citizen id is accepted, arbitrary ids are not', () => {
  assert.equal(validateGrievanceCreate({ ...valid(), citizenId: 'citizen-demo' }).citizenId, 'citizen-demo')
  for (const citizenId of ['citizen-guest', '123', { $ne: '' }, undefined]) {
    assert.ok(errorsOf(() => validateGrievanceCreate({ ...valid(), citizenId })).citizenId, String(citizenId))
  }
})

test('photo must be a local sample or an image data URL', () => {
  assert.equal(validateGrievanceCreate({ ...valid(), photoUrl: 'data:image/jpeg;base64,/9j/4AAQ' }).photoUrl, 'data:image/jpeg;base64,/9j/4AAQ')
  for (const photoUrl of ['http://evil.example/x.jpg', 'javascript:alert(1)', 'data:text/html;base64,PHNjcmlwdD4=', '/images/../../etc/passwd']) {
    assert.ok(errorsOf(() => validateGrievanceCreate({ ...valid(), photoUrl })).photoUrl, photoUrl)
  }
  const huge = `data:image/jpeg;base64,${'A'.repeat(1_600_000)}`
  assert.ok(errorsOf(() => validateGrievanceCreate({ ...valid(), photoUrl: huge })).photoUrl)
})

test('location and category are validated', () => {
  const errors = errorsOf(() => validateGrievanceCreate({ ...valid(), category: 'noise', location: { address: '', ward: 5, lat: 200 } }))
  for (const field of ['category', 'location.address', 'location.ward', 'location.city', 'location.district', 'location.lat', 'location.lng']) {
    assert.ok(errors[field], field)
  }
})

test('bad idempotency key is rejected', () => {
  assert.ok(errorsOf(() => validateGrievanceCreate({ ...valid(), clientRequestId: 'short' })).clientRequestId)
  assert.ok(errorsOf(() => validateGrievanceCreate({ ...valid(), clientRequestId: 'has spaces in it!' })).clientRequestId)
})

test('status update', () => {
  assert.deepEqual(
    validateStatusUpdate({ status: 'resolved', note: ' Fixed ', actor: 'Citizen' }),
    { status: 'resolved', note: 'Fixed', assignedTo: undefined, priority: undefined, officerNote: undefined, actor: 'Citizen' },
  )
  assert.equal(validateStatusUpdate({ status: 'assigned' }).actor, 'Municipal officer')
  assert.ok(errorsOf(() => validateStatusUpdate({ status: 'deleted' })).status)
  assert.ok(errorsOf(() => validateStatusUpdate({ status: { $ne: 1 } })).status)
})

test('list query accepts only validated filters (blocks operator injection)', () => {
  assert.deepEqual(validateGrievanceQuery({ status: 'resolved', limit: '10' }), { filter: { status: 'resolved' }, limit: 10 })
  assert.deepEqual(validateGrievanceQuery({}), { filter: {}, limit: 200 })
  assert.ok(errorsOf(() => validateGrievanceQuery({ citizenId: { $ne: '' } })).citizenId)
  assert.ok(errorsOf(() => validateGrievanceQuery({ status: ['resolved', 'x'] })).status)
  assert.ok(errorsOf(() => validateGrievanceQuery({ limit: '9999' })).limit)
})

test('service request inputs', () => {
  assert.equal(validateLpgBooking({ citizenId: 'citizen-demo' }).citizenId, 'citizen-demo')
  assert.ok(errorsOf(() => validateLpgBooking({})).citizenId)
  assert.ok(errorsOf(() => validateRationIssue({ citizenId: 'citizen-demo', description: 'short' })).description)
  assert.equal(validateRationIssue({ citizenId: 'citizen-demo', description: 'Shop opened very late today' }).description, 'Shop opened very late today')
})
