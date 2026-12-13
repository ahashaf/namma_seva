/** Text helpers shared by the AI-backed features. */

// eslint-disable-next-line no-control-regex
const CONTROL_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g
const URL_PATTERN = /\bhttps?:\/\/[^\s)]+/gi
const AADHAAR_LIKE = /\b\d{4}\s?\d{4}\s?\d{4}\b/g
const PHONE_LIKE = /(?<!\d)(?:\+91[\s-]?)?[6-9]\d{9}(?!\d)/g

/**
 * Removes identity numbers before text leaves the server for the AI service.
 * Aadhaar-like 12-digit groups and Indian mobile numbers are replaced.
 */
export function redactSensitive(text) {
  if (typeof text !== 'string') return ''
  return text.replace(AADHAAR_LIKE, '[redacted]').replace(PHONE_LIKE, '[redacted]')
}

/**
 * Keeps model output safe for the UI: no control characters, no URLs (the app
 * supplies official links) and a hard length limit. HTML is not removed because
 * the frontend renders this as text, never as HTML.
 */
export function safeText(value, max = 1200) {
  if (typeof value !== 'string') return ''
  return value
    .replace(CONTROL_CHARS, '')
    .replace(URL_PATTERN, '')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, max)
}

/** Parses a JSON answer, tolerating a ```json fence around it. */
export function parseAiJson(text) {
  if (typeof text !== 'string') return null
  const cleaned = text
    .replace(/^\s*```(?:json)?\s*/i, '')
    .replace(/\s*```\s*$/, '')
    .trim()
  const start = cleaned.indexOf('{')
  const end = cleaned.lastIndexOf('}')
  if (start === -1 || end <= start) return null
  try {
    const value = JSON.parse(cleaned.slice(start, end + 1))
    return value && typeof value === 'object' && !Array.isArray(value) ? value : null
  } catch {
    return null
  }
}

/** Keeps only scheme ids the catalogue actually returned. */
export function validateSchemeIds(value, allowedIds) {
  if (!Array.isArray(value)) return []
  const allowed = new Set(allowedIds)
  const seen = new Set()
  for (const item of value) {
    if (typeof item === 'string' && allowed.has(item) && !seen.has(item)) seen.add(item)
  }
  return [...seen]
}
