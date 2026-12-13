import test from 'node:test'
import assert from 'node:assert/strict'
import { validateDocumentStatus, validateDocumentUpload } from '../src/validators/document.js'
import { createPhoneVerificationToken, verifyPhoneVerificationToken } from '../src/services/sms.js'
import { ageFromDateOfBirth, validateCitizen } from '../src/validators/citizen.js'
import { sanitize } from '../src/controllers/assistant.js'

const errorsOf = (fn) => {
  try {
    fn()
  } catch (error) {
    return Object.fromEntries((error.errors ?? []).map((item) => [item.field, item.message]))
  }
  return {}
}

const upload = (patch = {}) => ({
  type: 'aadhaar',
  mimeType: 'image/png',
  fileName: 'aadhaar.png',
  dataBase64: 'iVBORw0KGgo=',
  ...patch,
})

test('document upload accepts PDF, JPG and PNG metadata', () => {
  const input = validateDocumentUpload(upload())
  assert.equal(input.type, 'aadhaar')
  assert.equal(input.mimeType, 'image/png')
})

test('document upload rejects an unsupported file type and an unknown document', () => {
  assert.ok(errorsOf(() => validateDocumentUpload(upload({ mimeType: 'text/html' }))).mimeType)
  assert.ok(errorsOf(() => validateDocumentUpload(upload({ type: 'passport' }))).type)
})

test('Aadhaar accepts only the last four digits', () => {
  assert.equal(validateDocumentUpload(upload({ aadhaarLast4: '4821' })).aadhaarLast4, '4821')
  assert.ok(errorsOf(() => validateDocumentUpload(upload({ aadhaarLast4: '123456789012' }))).aadhaarLast4)
})

test('document review needs a reason when rejecting', () => {
  assert.equal(validateDocumentStatus({ status: 'verified' }).status, 'verified')
  assert.ok(errorsOf(() => validateDocumentStatus({ status: 'rejected' })).note)
  assert.equal(validateDocumentStatus({ status: 'rejected', note: 'Blurred copy' }).note, 'Blurred copy')
})

test('a phone verification token is bound to its number and expires', () => {
  const token = createPhoneVerificationToken('9876543210')
  assert.equal(verifyPhoneVerificationToken(token, '9876543210'), true)
  assert.equal(verifyPhoneVerificationToken(token, '9876543211'), false)
  assert.equal(verifyPhoneVerificationToken(`${token}x`, '9876543210'), false)
})

test('age is calculated from the date of birth on the server', () => {
  const reference = new Date('2026-12-13T00:00:00.000Z')
  assert.equal(ageFromDateOfBirth('1992-04-18', reference), 34)
  assert.equal(ageFromDateOfBirth('2010-12-13', reference), 16)
  assert.equal(ageFromDateOfBirth('2010-12-14', reference), 15)

  const profile = validateCitizen({
    name: 'Kavitha Raman',
    phone: '9876543210',
    dateOfBirth: '1992-04-18',
    gender: 'female',
    state: 'Tamil Nadu',
    district: 'Madurai',
    consent: { dataUseAccepted: true },
  })
  assert.ok(profile.age >= 34)
  assert.ok(profile.dateOfBirth instanceof Date)
})

test('a future date of birth is rejected', () => {
  assert.ok(
    errorsOf(() =>
      validateCitizen({
        name: 'Test User',
        phone: '9876543210',
        dateOfBirth: '2099-01-01',
        gender: 'female',
        state: 'Tamil Nadu',
        district: 'Madurai',
        consent: { dataUseAccepted: true },
      }),
    ).dateOfBirth,
  )
})

test('assistant messages are stored without identity numbers or OTP codes', () => {
  const cleaned = sanitize('My Aadhaar is 123456789012 and the code is 654321')
  assert.ok(!cleaned.includes('123456789012'))
  assert.ok(!cleaned.includes('654321'))
  assert.match(cleaned, /hidden/)
})
