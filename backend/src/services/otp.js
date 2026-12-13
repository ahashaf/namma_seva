import { createHmac, randomInt } from 'node:crypto'
import { authSecret, safeEqual } from './token.js'

/** Six digits, including leading zeros. */
export function generateOtp() {
  return String(randomInt(0, 1_000_000)).padStart(6, '0')
}

/**
 * The code is never stored in clear text. It is keyed with the challenge id and
 * the server secret, so a database dump alone cannot be replayed against OTP
 * verification (and the short code is also rate limited to 5 attempts).
 */
export function hashOtp(challengeId, code) {
  return createHmac('sha256', authSecret()).update(`otp:${challengeId}:${code}`).digest('hex')
}

export function otpMatches(challengeId, code, storedHash) {
  return safeEqual(hashOtp(challengeId, code), storedHash)
}

export const OTP_EXPIRY_MINUTES = 5
export const OTP_MAX_ATTEMPTS = 5
/** Seconds before a new code can be requested for the same number. */
export const OTP_RESEND_COOLDOWN_SECONDS = 30
