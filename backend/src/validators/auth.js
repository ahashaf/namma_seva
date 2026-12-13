import { normalizeIndianMobile } from '../utils/phone.js'
import { createCollector, readEnum, readText, requireBody } from './helpers.js'

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i
const OBJECT_ID = /^[a-f0-9]{24}$/i

const readEmail = (c, body) => {
  const value = readText(c, body, 'email', { label: 'Email address', max: 120 })
  if (value === undefined) return undefined
  if (!EMAIL_PATTERN.test(value)) {
    c.add('email', 'Enter a valid email address, e.g. name@example.com.')
    return undefined
  }
  return value.toLowerCase()
}

const readPassword = (c, body, key = 'password') => {
  const value = readText(c, body, key, { label: 'Password', min: 8, max: 200 })
  if (value === undefined) return undefined
  if (!/[a-zA-Z]/.test(value) || !/\d/.test(value)) {
    c.add(key, 'Include at least one letter and one number.')
    return undefined
  }
  return value
}

const readPhone = (c, body) => {
  const raw = readText(c, body, 'phone', { label: 'Mobile number', min: 1, max: 20 })
  if (raw === undefined) return undefined
  const phone = normalizeIndianMobile(raw)
  if (!phone) {
    c.add('phone', 'Enter a valid 10-digit Indian mobile number (starting with 6-9).')
    return undefined
  }
  return phone
}

/** POST /auth/register */
export function validateRegister(body) {
  requireBody(body)
  const c = createCollector()

  const input = {
    name: readText(c, body, 'name', { label: 'Full name', min: 2, max: 80 }),
    email: readEmail(c, body),
    phone: readPhone(c, body),
    password: readPassword(c, body),
    role: readEnum(c, body, 'role', ['citizen', 'officer'], { label: 'Account type', required: false }) ?? 'citizen',
    officerCode: readText(c, body, 'officerCode', {
      label: 'Officer access code',
      min: 4,
      max: 100,
      required: false,
    }),
    phoneVerificationToken: readText(c, body, 'phoneVerificationToken', {
      label: 'Mobile verification proof',
      max: 400,
      required: false,
    }),
  }

  c.throwIfInvalid()
  return input
}

/** POST /auth/login — `identifier` is an email address or a mobile number. */
export function validateLogin(body) {
  requireBody(body)
  const c = createCollector()

  const raw = readText(c, body, 'identifier', { label: 'Email or mobile number', max: 120 })
  let identifier = raw
  if (raw !== undefined) {
    const phone = normalizeIndianMobile(raw)
    if (phone) identifier = phone
    else if (!EMAIL_PATTERN.test(raw.trim())) {
      c.add('identifier', 'Enter a valid email address or 10-digit mobile number.')
      identifier = undefined
    } else identifier = raw.trim().toLowerCase()
  }

  const input = { identifier, password: readText(c, body, 'password', { label: 'Password', max: 200 }) }
  c.throwIfInvalid()
  return input
}

/** POST /auth/otp/request */
export function validateOtpRequest(body) {
  requireBody(body)
  const c = createCollector()
  const phone = readPhone(c, body)
  c.throwIfInvalid()
  return { phone }
}

/** POST /auth/otp/verify */
export function validateOtpVerify(body) {
  requireBody(body)
  const c = createCollector()

  const challengeId = readText(c, body, 'challengeId', { label: 'Challenge id', max: 64 })
  if (challengeId !== undefined && !OBJECT_ID.test(challengeId)) {
    c.add('challengeId', 'This sign-in attempt is not valid. Request a new code.')
  }

  const code = readText(c, body, 'code', { label: 'One-time password', max: 10 })
  if (code !== undefined && !/^\d{6}$/.test(code.trim())) {
    c.add('code', 'Enter the 6-digit code from the SMS.')
  }

  c.throwIfInvalid()
  return { challengeId, code: code.trim() }
}
