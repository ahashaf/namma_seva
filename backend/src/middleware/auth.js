import { Account } from '../models/Account.js'
import { ApiError } from '../utils/ApiError.js'
import { asyncHandler } from '../utils/asyncHandler.js'
import { verifyToken } from '../services/token.js'

function readBearer(req) {
  const header = req.headers.authorization
  if (typeof header !== 'string' || !header.startsWith('Bearer ')) return ''
  return header.slice('Bearer '.length).trim()
}

/**
 * Requires a valid session token. The account is loaded from the database on
 * every request, so a deactivated account or an old token version is rejected
 * immediately instead of lasting until the token expires.
 */
export const authenticate = asyncHandler(async (req, _res, next) => {
  const token = readBearer(req)
  if (!token) throw ApiError.unauthorized('Sign in to continue.')

  const payload = verifyToken(token)
  if (!payload) throw ApiError.unauthorized('Your session has ended. Sign in again.')

  const account = await Account.findById(payload.sub)
  if (!account || !account.active) {
    throw ApiError.unauthorized('Your session has ended. Sign in again.')
  }
  if ((account.tokenVersion ?? 0) !== (payload.ver ?? 0)) {
    throw ApiError.unauthorized('You signed out on another device. Sign in again.')
  }

  req.account = account
  req.auth = payload
  next()
})

/** Optional session: used where a request works for guests but is personalised. */
export const optionalAuth = asyncHandler(async (req, _res, next) => {
  const token = readBearer(req)
  if (!token) return next()
  const payload = verifyToken(token)
  if (payload) {
    const account = await Account.findById(payload.sub)
    if (account?.active && (account.tokenVersion ?? 0) === (payload.ver ?? 0)) {
      req.account = account
      req.auth = payload
    }
  }
  next()
})

/** Role-based access control. Always checked against the stored account role. */
export function requireRole(...roles) {
  return (req, _res, next) => {
    if (!req.account) return next(ApiError.unauthorized('Sign in to continue.'))
    if (!roles.includes(req.account.role)) {
      return next(ApiError.forbidden('Your account is not allowed to do that.'))
    }
    next()
  }
}
