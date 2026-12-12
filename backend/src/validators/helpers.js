import { ApiError } from '../utils/ApiError.js'

export const OBJECT_ID_PATTERN = /^[a-f0-9]{24}$/i
export const DEMO_CITIZEN_ID = 'citizen-demo'
export const CLIENT_REQUEST_ID_PATTERN = /^[A-Za-z0-9_-]{8,64}$/

export const isPlainObject = (value) =>
  value !== null && typeof value === 'object' && !Array.isArray(value)

export const isObjectId = (value) => typeof value === 'string' && OBJECT_ID_PATTERN.test(value)

/** Collects field errors so the client gets every problem at once. */
export function createCollector() {
  const errors = []
  return {
    errors,
    add(field, message) {
      errors.push({ field, message })
    },
    throwIfInvalid() {
      if (errors.length) throw ApiError.validation(errors)
    },
  }
}

/** Removes control characters (keeps tab / newline) and trims. */
// eslint-disable-next-line no-control-regex
const stripControl = (value) => value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim()

export function readText(c, source, key, { label, min = 1, max, required = true, path = key }) {
  const raw = source[key]
  if (raw === undefined || raw === null) {
    if (required) c.add(path, `${label} is required.`)
    return undefined
  }
  if (typeof raw !== 'string') {
    c.add(path, `${label} must be text.`)
    return undefined
  }
  const value = stripControl(raw)
  if (value === '') {
    if (required) c.add(path, `${label} is required.`)
    return undefined
  }
  if (value.length < min) {
    c.add(path, `${label} must be at least ${min} characters.`)
    return undefined
  }
  if (value.length > max) {
    c.add(path, `${label} must be at most ${max} characters.`)
    return undefined
  }
  return value
}

export function readEnum(c, source, key, allowed, { label, required = true, allowEmpty = false, path = key }) {
  const raw = source[key]
  if (raw === undefined || raw === null) {
    if (required) c.add(path, `${label} is required.`)
    return undefined
  }
  if (raw === '' && allowEmpty) return ''
  if (typeof raw !== 'string' || !allowed.includes(raw)) {
    c.add(path, `${label} has an unsupported value.`)
    return undefined
  }
  return raw
}

export function readInt(c, source, key, { label, min, max, required = true, path = key }) {
  const raw = source[key]
  if (raw === undefined || raw === null || raw === '') {
    if (required) c.add(path, `${label} is required.`)
    return undefined
  }
  if (typeof raw !== 'number' || !Number.isInteger(raw) || raw < min || raw > max) {
    c.add(path, `${label} must be a whole number between ${min} and ${max}.`)
    return undefined
  }
  return raw
}

export function readNumber(c, source, key, { label, min, max, required = true, path = key }) {
  const raw = source[key]
  if (raw === undefined || raw === null) {
    if (required) c.add(path, `${label} is required.`)
    return undefined
  }
  if (typeof raw !== 'number' || !Number.isFinite(raw) || raw < min || raw > max) {
    c.add(path, `${label} must be a number between ${min} and ${max}.`)
    return undefined
  }
  return raw
}

export function readBool(c, source, key, { label, fallback, path = key }) {
  const raw = source[key]
  if (raw === undefined || raw === null) return fallback
  if (typeof raw !== 'boolean') {
    c.add(path, `${label} must be true or false.`)
    return fallback
  }
  return raw
}

export function readEnumArray(c, source, key, allowed, { label, max = 20, path = key }) {
  const raw = source[key]
  if (raw === undefined || raw === null) return []
  if (!Array.isArray(raw) || raw.length > max) {
    c.add(path, `${label} must be a list of at most ${max} items.`)
    return []
  }
  const invalid = raw.some((item) => typeof item !== 'string' || !allowed.includes(item))
  if (invalid) {
    c.add(path, `${label} contains an unsupported value.`)
    return []
  }
  return [...new Set(raw)]
}

/** Reads a nested object, reporting a clear error when it is the wrong type. */
export function readObject(c, source, key, { label, required = false, path = key }) {
  const raw = source[key]
  if (raw === undefined || raw === null) {
    if (required) c.add(path, `${label} is required.`)
    return {}
  }
  if (!isPlainObject(raw)) {
    c.add(path, `${label} must be an object.`)
    return {}
  }
  return raw
}

export function readClientRequestId(c, source) {
  const raw = source.clientRequestId
  if (raw === undefined || raw === null || raw === '') return undefined
  if (typeof raw !== 'string' || !CLIENT_REQUEST_ID_PATTERN.test(raw)) {
    c.add('clientRequestId', 'clientRequestId must be 8-64 letters, digits, "-" or "_".')
    return undefined
  }
  return raw
}

export function requireBody(body) {
  if (!isPlainObject(body)) {
    throw ApiError.badRequest('Request body must be a JSON object.')
  }
  return body
}
