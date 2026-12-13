import test from 'node:test'
import assert from 'node:assert/strict'
import {
  applicationReadiness,
  isAllowedDocumentType,
  requirementsFor,
} from '../src/services/documentRequirements.js'
import { validateApplicationReview } from '../src/validators/document.js'

const scheme = (patch = {}) => ({
  id: 'pm-kisan',
  requiredDocuments: ['aadhaar', 'land-records', 'bank-passbook'],
  ...patch,
})

const doc = (type, status = 'pending_review', uploadedAt = '2026-12-01T10:00:00.000Z') => ({
  id: `${type}-1`,
  type,
  status,
  fileName: `${type}.pdf`,
  uploadedAt,
})

const errorsOf = (fn) => {
  try {
    fn()
  } catch (error) {
    return Object.fromEntries((error.errors ?? []).map((item) => [item.field, item.message]))
  }
  return {}
}

test('a scheme checklist lists only its own required and optional documents', () => {
  const requirements = requirementsFor(scheme())
  assert.deepEqual(
    requirements.map((row) => row.type),
    ['aadhaar', 'land-records', 'bank-passbook', 'voter-id'],
  )
  assert.equal(requirements.filter((row) => row.mandatory).length, 3)
  assert.equal(requirements.find((row) => row.type === 'voter-id').mandatory, false)
})

test('a scheme never offers a document it does not ask for', () => {
  assert.equal(isAllowedDocumentType(scheme(), 'aadhaar'), true)
  assert.equal(isAllowedDocumentType(scheme(), 'voter-id'), true)
  assert.equal(isAllowedDocumentType(scheme(), 'community-certificate'), false)
})

test('checklist labels carry English and Tamil text', () => {
  const aadhaar = requirementsFor(scheme()).find((row) => row.type === 'aadhaar')
  assert.equal(aadhaar.label, 'Aadhaar Card')
  assert.equal(aadhaar.labelTa, 'ஆதார் அட்டை')
  assert.ok(aadhaar.instructionsTa.length > 0)
})

test('readiness is pending while a mandatory document is missing', () => {
  const result = applicationReadiness(requirementsFor(scheme()), [doc('aadhaar'), doc('bank-passbook')])
  assert.equal(result.readiness, 'pending')
  assert.equal(result.canSubmit, false)
  assert.deepEqual(result.pending, ['land-records'])
})

test('readiness is completed when every mandatory document is uploaded', () => {
  const result = applicationReadiness(requirementsFor(scheme()), [
    doc('aadhaar'),
    doc('land-records'),
    doc('bank-passbook'),
  ])
  assert.equal(result.readiness, 'completed')
  assert.equal(result.canSubmit, true)
  assert.equal(result.items.find((item) => item.type === 'aadhaar').state, 'under_review')
})

test('readiness is verified only when every mandatory document is approved', () => {
  const partial = applicationReadiness(requirementsFor(scheme()), [
    doc('aadhaar', 'verified'),
    doc('land-records', 'pending_review'),
    doc('bank-passbook', 'verified'),
  ])
  assert.equal(partial.readiness, 'completed')

  const all = applicationReadiness(requirementsFor(scheme()), [
    doc('aadhaar', 'verified'),
    doc('land-records', 'verified'),
    doc('bank-passbook', 'verified'),
  ])
  assert.equal(all.readiness, 'verified')
})

test('a rejected mandatory document blocks submission until it is replaced', () => {
  const result = applicationReadiness(requirementsFor(scheme()), [
    doc('aadhaar', 'verified'),
    doc('land-records', 'rejected'),
    doc('bank-passbook', 'verified'),
  ])
  assert.equal(result.readiness, 'pending')
  assert.equal(result.canSubmit, false)
  assert.deepEqual(result.rejected, ['land-records'])
})

test('an optional document does not block submission', () => {
  const result = applicationReadiness(requirementsFor(scheme()), [
    doc('aadhaar'),
    doc('land-records'),
    doc('bank-passbook'),
    doc('voter-id', 'rejected'),
  ])
  assert.equal(result.canSubmit, true)
})

test('the newest upload wins when a document was replaced', () => {
  const result = applicationReadiness(
    requirementsFor(scheme({ requiredDocuments: ['aadhaar'] })),
    [doc('aadhaar', 'rejected', '2026-11-01T10:00:00.000Z'), doc('aadhaar', 'verified', '2026-12-02T10:00:00.000Z')],
  )
  assert.equal(result.items.find((item) => item.type === 'aadhaar').state, 'verified')
})

test('application review needs a reason when rejecting', () => {
  assert.equal(validateApplicationReview({ status: 'approved' }).status, 'approved')
  assert.ok(errorsOf(() => validateApplicationReview({ status: 'rejected' })).note)
  assert.equal(validateApplicationReview({ status: 'rejected', note: 'Address mismatch' }).note, 'Address mismatch')
  assert.ok(errorsOf(() => validateApplicationReview({ status: 'approved', note: 'x'.repeat(300) })).note)
})
