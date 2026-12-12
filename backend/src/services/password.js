import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'

/**
 * Password hashing with scrypt (built into Node, no extra dependency).
 *
 * Stored format: `scrypt$<salt base64>$<derived key base64>`.
 * The salt is random per password, so two equal passwords never share a hash.
 * Verification uses a constant-time comparison.
 */

const scrypt = promisify(scryptCallback)

const KEY_LENGTH = 64
const SALT_LENGTH = 16
const PREFIX = 'scrypt'

export async function hashPassword(password) {
  if (typeof password !== 'string' || password.length === 0) {
    throw new Error('A password is required.')
  }
  const salt = randomBytes(SALT_LENGTH)
  const derived = await scrypt(password, salt, KEY_LENGTH)
  return `${PREFIX}$${salt.toString('base64')}$${Buffer.from(derived).toString('base64')}`
}

export async function verifyPassword(password, stored) {
  if (typeof password !== 'string' || typeof stored !== 'string') return false

  const [prefix, saltText, keyText] = stored.split('$')
  if (prefix !== PREFIX || !saltText || !keyText) return false

  try {
    const salt = Buffer.from(saltText, 'base64')
    const expected = Buffer.from(keyText, 'base64')
    if (expected.length === 0) return false
    const derived = Buffer.from(await scrypt(password, salt, expected.length))
    return derived.length === expected.length && timingSafeEqual(derived, expected)
  } catch {
    return false
  }
}
