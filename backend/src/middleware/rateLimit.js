import rateLimit from 'express-rate-limit'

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

/** Strictest limit: creating a profile (guards against bulk fake registrations). */
export const registrationLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: tooMany,
})
