import test from 'node:test'
import assert from 'node:assert/strict'
import { hashPassword, verifyPassword } from '../src/services/password.js'
import { signToken, verifyToken } from '../src/services/token.js'
import { generateOtp, hashOtp, otpMatches } from '../src/services/otp.js'
import { maskPhone, normalizeIndianMobile } from '../src/utils/phone.js'
import {
  validateLogin,
  validateOtpRequest,
  validateOtpVerify,
  validateRegister,
} from '../src/validators/auth.js'

/** Authentication unit tests. No database is needed. */

test('passwords are salted and verified', async () => {
  const first = await hashPassword('Citizen@123')
  const second = await hashPassword('Citizen@123')

  assert.notEqual(first, second, 'two hashes of one password must differ (random salt)')
  assert.match(first, /^scrypt\$/)
  assert.ok(!first.includes('Citizen@123'))

  assert.equal(await verifyPassword('Citizen@123', first), true)
  assert.equal(await verifyPassword('Citizen@123', second), true)
  assert.equal(await verifyPassword('Citizen@124', first), false)
  assert.equal(await verifyPassword('Citizen@123', 'not-a-hash'), false)
  assert.equal(await verifyPassword('Citizen@123', ''), false)
})

test('session tokens verify and reject tampering', () => {
  const { token, expiresAt } = signToken({
    accountId: '64b7f0c2f1a2b3c4d5e6f7a8',
    role: 'citizen',
    citizenId: '64b7f0c2f1a2b3c4d5e6f7a9',
    tokenVersion: 3,
  })

  const payload = verifyToken(token)
  assert.equal(payload.sub, '64b7f0c2f1a2b3c4d5e6f7a8')
  assert.equal(payload.role, 'citizen')
  assert.equal(payload.citizenId, '64b7f0c2f1a2b3c4d5e6f7a9')
  assert.equal(payload.ver, 3)
  assert.ok(new Date(expiresAt).getTime() > Date.now())

  assert.deepEqual(verifyToken(token), payload, 'a token must verify twice')

  const [header, body, signature] = token.split('.')
  const forged = JSON.parse(Buffer.from(body, 'base64url').toString())
  forged.role = 'officer'
  const forgedToken = `${header}.${Buffer.from(JSON.stringify(forged)).toString('base64url')}.${signature}`
  assert.equal(verifyToken(forgedToken), null, 'changing the role must invalidate the token')

  assert.equal(verifyToken(`${token}x`), null)
  assert.equal(verifyToken('not.a.token'), null)
  assert.equal(verifyToken(''), null)
  assert.equal(verifyToken(undefined), null)
})

test('an expired token is rejected', () => {
  const realNow = Date.now
  const { token } = signToken({ accountId: '64b7f0c2f1a2b3c4d5e6f7a8', role: 'officer' })
  Date.now = () => realNow() + 1000 * 60 * 60 * 24 * 365
  try {
    assert.equal(verifyToken(token), null)
  } finally {
    Date.now = realNow
  }
})

test('OTP codes are six digits, hashed and compared in constant time', () => {
  const code = generateOtp()
  assert.match(code, /^\d{6}$/)

  const hash = hashOtp('64b7f0c2f1a2b3c4d5e6f7a8', code)
  assert.match(hash, /^[a-f0-9]{64}$/)
  assert.ok(!hash.includes(code))
  assert.equal(otpMatches('64b7f0c2f1a2b3c4d5e6f7a8', code, hash), true)
  assert.equal(otpMatches('64b7f0c2f1a2b3c4d5e6f7a8', '000000', hash), false)
  assert.equal(otpMatches('64b7f0c2f1a2b3c4d5e6f7a9', code, hash), false)
})

test('maskPhone hides all but the last four digits', () => {
  assert.equal(maskPhone('9876543210'), '+91 ******3210')
  assert.equal(maskPhone('+91 98765 43210'), '+91 ******3210')
  assert.equal(maskPhone(undefined), '')
  assert.equal(normalizeIndianMobile('+91 98765 43210'), '9876543210')
})

test('register validation rejects weak or malformed input', () => {
  assert.throws(() => validateRegister({ name: 'A', email: 'bad', phone: '12345', password: 'short' }), (error) => {
    const fields = error.errors.map((item) => item.field)
    assert.ok(fields.includes('name'))
    assert.ok(fields.includes('email'))
    assert.ok(fields.includes('phone'))
    assert.ok(fields.includes('password'))
    return true
  })

  assert.throws(() =>
    validateRegister({
      name: 'Kavitha Raman',
      email: 'kavitha@example.com',
      phone: '9876543210',
      password: 'onlyletters',
    }),
  )

  const input = validateRegister({
    name: 'Kavitha Raman',
    email: 'Kavitha@Example.com',
    phone: '+91 98765 43210',
    password: 'Citizen@123',
  })
  assert.equal(input.email, 'kavitha@example.com')
  assert.equal(input.phone, '9876543210')
  assert.equal(input.role, 'citizen', 'citizen is the default role')
})

test('login accepts an email or a mobile number', () => {
  assert.equal(validateLogin({ identifier: '  OFFICER@NammaSeva.in ', password: 'x' }).identifier, 'officer@nammaseva.in')
  assert.equal(validateLogin({ identifier: '+91 90000 00002', password: 'x' }).identifier, '9000000002')
  assert.throws(() => validateLogin({ identifier: 'nobody', password: 'x' }))
  assert.throws(() => validateLogin({ email: 'a@b.com', password: 'x' }), 'unknown fields are not a login identifier')
})

test('OTP validation requires a code of six digits and a valid challenge', () => {
  assert.throws(() => validateOtpRequest({ phone: '12345' }))
  assert.equal(validateOtpRequest({ phone: '+91 90000 00001' }).phone, '9000000001')

  assert.throws(() => validateOtpVerify({ challengeId: 'nope', code: '12' }))
  assert.throws(() => validateOtpVerify({ challengeId: '64b7f0c2f1a2b3c4d5e6f7a8', code: 'abcdef' }))
  assert.equal(
    validateOtpVerify({ challengeId: '64b7f0c2f1a2b3c4d5e6f7a8', code: '123456' }).code,
    '123456',
  )
})
