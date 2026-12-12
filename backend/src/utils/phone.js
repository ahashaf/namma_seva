/**
 * Normalises an Indian mobile number to its 10-digit national form, or returns
 * null when it is not valid. Accepts "98765 43210", "+91 98765-43210",
 * "919876543210", "09876543210" and "0091 9876543210".
 * Phone numbers are always handled and stored as STRINGS (never Numbers) so
 * leading zeros and "+" are never lost.
 */
export function normalizeIndianMobile(input) {
  if (typeof input !== 'string') return null
  let value = input.trim().replace(/[\s\-().]/g, '')
  if (value.startsWith('+')) {
    if (!value.startsWith('+91')) return null
    value = value.slice(3)
  } else if (value.startsWith('0091')) {
    value = value.slice(4)
  } else if (value.length === 12 && value.startsWith('91')) {
    value = value.slice(2)
  } else if (value.length === 11 && value.startsWith('0')) {
    value = value.slice(1)
  }
  // Indian mobile numbers are 10 digits and start with 6, 7, 8 or 9.
  return /^[6-9]\d{9}$/.test(value) ? value : null
}

/** Hides most of a number: 9876543210 -> +91 ******3210. */
export function maskPhone(input) {
  if (typeof input !== 'string') return ''
  const digits = input.replace(/\D/g, '').slice(-10)
  if (digits.length !== 10) return '******'
  return `+91 ******${digits.slice(-4)}`
}
