import { normalizeIndianMobile } from '../utils/phone.js'
import { createCollector, readEnum, readInt, readNumber, readText, requireBody } from './helpers.js'

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i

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

const INCOME_SOURCES = ['agriculture', 'daily-wage', 'salaried', 'business', 'pension', 'other']

const readAadhaar = (c, body) => {
  const raw = readText(c, body, 'aadhaarNumber', { label: 'Aadhaar number', max: 20 })
  if (raw === undefined) return undefined
  const value = raw.replace(/\s/g, '')
  if (!/^[2-9]\d{11}$/.test(value)) {
    c.add('aadhaarNumber', 'Enter a valid 12-digit Aadhaar number.')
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
    aadhaarNumber: readAadhaar(c, body),
    annualFamilyIncome: readNumber(c, body, 'annualFamilyIncome', {
      label: 'Annual family income',
      min: 0,
      max: 100000000,
    }),
    familyMembers: readInt(c, body, 'familyMembers', {
      label: 'Number of family members',
      min: 1,
      max: 30,
    }),
    earningMembers: readInt(c, body, 'earningMembers', {
      label: 'Number of earning members',
      min: 0,
      max: 30,
      required: false,
    }),
    incomeSource: readEnum(c, body, 'incomeSource', INCOME_SOURCES, { label: 'Main income source' }),
    role: readEnum(c, body, 'role', ['citizen', 'officer'], { label: 'Account type', required: false }) ?? 'citizen',
    officerCode: readText(c, body, 'officerCode', {
      label: 'Officer access code',
      min: 4,
      max: 100,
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
