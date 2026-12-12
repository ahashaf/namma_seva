/**
 * Normalises an Indian mobile number to its 10-digit national form, or returns
 * null when it is not valid. Mirrors `backend/src/utils/phone.js` so the form
 * and the API always agree. Phone numbers are strings, never numbers.
 */
export function normalizeIndianMobile(input: string | undefined | null): string | null {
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
  return /^[6-9]\d{9}$/.test(value) ? value : null
}

export const PHONE_ERROR = 'Enter a valid 10-digit mobile number (starting with 6, 7, 8 or 9).'
