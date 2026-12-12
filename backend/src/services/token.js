import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto'
import { env } from '../config/env.js'

/**
 * Compact signed session tokens (JWT format, HS256).
 *
 * The payload carries the account id, role, linked citizen id and a token
 * version. The version is copied from the account document, so `logout`
 * (which increments it) invalidates every token issued before it.
 *
 * The secret comes from AUTH_TOKEN_SECRET. When it is missing in development a
 * random per-process secret is used, which keeps tokens safe but means sessions
 * end when the server restarts. Production startup requires a real secret.
 */

const HEADER = { alg: 'HS256', typ: 'JWT' }

let temporarySecret = null

export function authSecret() {
  if (env.authTokenSecret) return env.authTokenSecret
  if (!temporarySecret) {
    temporarySecret = randomBytes(48).toString('base64url')
    console.warn(
      '[auth] AUTH_TOKEN_SECRET is not set. Using a temporary secret until restart. Set it in backend/.env.',
    )
  }
  return temporarySecret
}

const encode = (value) => Buffer.from(value).toString('base64url')

function sign(body) {
  return createHmac('sha256', authSecret()).update(body).digest('base64url')
}

/** Constant-time string comparison for hex/base64url digests of equal length. */
export function safeEqual(left, right) {
  if (typeof left !== 'string' || typeof right !== 'string' || left.length !== right.length) return false
  return timingSafeEqual(Buffer.from(left), Buffer.from(right))
}

export function signToken({ accountId, role, citizenId = null, tokenVersion = 0 }) {
  const issuedAt = Math.floor(Date.now() / 1000)
  const expiresAt = issuedAt + env.authTokenTtlMinutes * 60
  const payload = {
    sub: String(accountId),
    role,
    citizenId: citizenId ?? null,
    ver: tokenVersion,
    iat: issuedAt,
    exp: expiresAt,
  }
  const body = `${encode(JSON.stringify(HEADER))}.${encode(JSON.stringify(payload))}`
  return {
    token: `${body}.${sign(body)}`,
    expiresAt: new Date(expiresAt * 1000).toISOString(),
  }
}

/** Returns the payload, or null when the token is malformed, tampered with or expired. */
export function verifyToken(token) {
  if (typeof token !== 'string') return null
  const parts = token.split('.')
  if (parts.length !== 3) return null

  const [header, payload, signature] = parts
  if (!safeEqual(signature, sign(`${header}.${payload}`))) return null

  let parsed
  try {
    parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'))
  } catch {
    return null
  }
  if (!parsed || typeof parsed.sub !== 'string') return null
  if (typeof parsed.exp !== 'number' || parsed.exp * 1000 <= Date.now()) return null
  return parsed
}
