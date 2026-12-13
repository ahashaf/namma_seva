/** Shared, framework-free form validation used by the auth screens and service. */

export const PASSWORD_MIN_LENGTH = 8

export function normalizeIdentifier(value: string) {
  return value.trim().toLowerCase()
}

export function normalizePhone(value: string) {
  return value.replace(/\D/g, '').replace(/^91(?=\d{10}$)/, '')
}

export function isValidEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(value.trim())
}

export function isValidPhone(value: string) {
  return /^[6-9]\d{9}$/.test(normalizePhone(value))
}

export function validateName(value: string) {
  if (!value.trim()) return 'Enter your full name.'
  if (value.trim().length < 2) return 'Enter at least 2 characters.'
  if (!/^[a-zA-Z\u0B80-\u0BFF\s.'-]+$/.test(value.trim())) return 'Use letters, spaces, hyphens or apostrophes only.'
  return null
}

export function validateEmail(value: string) {
  if (!value.trim()) return 'Enter your email address.'
  if (!isValidEmail(value)) return 'Enter a valid email address, e.g. name@example.com.'
  return null
}

export function validatePhone(value: string) {
  if (!value.trim()) return 'Enter your mobile number.'
  if (!isValidPhone(value)) return 'Enter a valid 10-digit Indian mobile number.'
  return null
}

export function validateAadhaar(value: string) {
  if (!value.trim()) return 'Enter your Aadhaar number.'
  if (!/^[2-9]\d{11}$/.test(value.replace(/\s/g, ''))) {
    return 'Enter a valid 12-digit Aadhaar number.'
  }
  return null
}

export function validateAnnualIncome(value: string) {
  if (!value.trim()) return 'Enter your annual family income.'
  const amount = Number(value)
  if (!Number.isFinite(amount) || amount < 0) return 'Enter an amount of 0 or more.'
  return null
}

export function validateFamilyMembers(value: string) {
  if (!value.trim()) return 'Enter the number of family members.'
  const count = Number(value)
  if (!Number.isInteger(count) || count < 1 || count > 30) return 'Enter a number between 1 and 30.'
  return null
}

export function validateEarningMembers(value: string) {
  if (!value.trim()) return null
  const count = Number(value)
  if (!Number.isInteger(count) || count < 0 || count > 30) return 'Enter a number between 0 and 30.'
  return null
}

export function validatePassword(value: string) {
  if (!value) return 'Enter a password.'
  if (value.length < PASSWORD_MIN_LENGTH) return `Use at least ${PASSWORD_MIN_LENGTH} characters.`
  if (!/[a-zA-Z]/.test(value) || !/\d/.test(value)) return 'Include at least one letter and one number.'
  return null
}

export function validatePasswordConfirmation(password: string, confirmation: string) {
  if (!confirmation) return 'Re-enter your password.'
  if (password !== confirmation) return 'Passwords do not match.'
  return null
}

export interface PasswordStrength {
  score: 0 | 1 | 2 | 3 | 4
  label: string
  unmet: string[]
}

export function getPasswordStrength(value: string): PasswordStrength {
  const checks = [
    { met: value.length >= PASSWORD_MIN_LENGTH, hint: `at least ${PASSWORD_MIN_LENGTH} characters` },
    { met: /[a-z]/.test(value) && /[A-Z]/.test(value), hint: 'upper and lower case letters' },
    { met: /\d/.test(value), hint: 'a number' },
    { met: /[^a-zA-Z0-9]/.test(value), hint: 'a symbol' },
  ]
  const met = checks.filter((check) => check.met).length
  const score = (value ? Math.max(1, met) : 0) as PasswordStrength['score']
  const label = ['Too short', 'Weak', 'Fair', 'Good', 'Strong'][score]
  return { score, label, unmet: checks.filter((check) => !check.met).map((check) => check.hint) }
}

export function isValidIdentifier(value: string) {
  return isValidEmail(value) || isValidPhone(value)
}

/** Flattens a validation record into the first message, for inline banners. */
export function firstError(errors: Record<string, string | null | undefined>) {
  return Object.values(errors).find((message): message is string => Boolean(message)) ?? null
}
