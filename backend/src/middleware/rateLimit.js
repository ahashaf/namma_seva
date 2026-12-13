import rateLimit from 'express-rate-limit'

const positiveInt = (value, fallback) => {
  const parsed = Number(value)
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback
}

// Limits can be raised for load tests or a shared office network (see backend/.env.example).
const AUTH_LIMIT = positiveInt(process.env.AUTH_RATE_LIMIT_MAX, 10)
const OTP_LIMIT = positiveInt(process.env.OTP_RATE_LIMIT_MAX, 5)
const AI_LIMIT = positiveInt(process.env.AI_RATE_LIMIT_MAX, 20)

const tooMany = {
  success: false,
  message: 'Too many requests from this device. Please wait a few minutes and try again.',
}

/** Generous limit for every API call. */
export const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 600,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: tooMany,
})

/** Tighter limit for requests that create or change data. */
export const writeLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 80,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: (req) => req.method === 'GET' || req.method === 'OPTIONS',
  message: tooMany,
})

/** Sign-in, registration and OTP: slow enough to make password guessing impractical. */
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: AUTH_LIMIT,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many sign-in attempts. Please wait a few minutes and try again.',
  },
})

export const otpLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: OTP_LIMIT,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many code requests. Please wait a few minutes before trying again.',
  },
})

/** AI answers and rankings: each call can reach the external model. */
export const aiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: AI_LIMIT,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many AI requests. Please wait a few minutes and try again.',
  },
})

/** Strictest limit: creating a profile (guards against bulk fake registrations). */
export const registrationLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: tooMany,
})
