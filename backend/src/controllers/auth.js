import { env } from '../config/env.js'
import { Account } from '../models/Account.js'
import { OtpChallenge } from '../models/OtpChallenge.js'
import { hashPassword, verifyPassword } from '../services/password.js'
import { OTP_EXPIRY_MINUTES, OTP_MAX_ATTEMPTS, generateOtp, hashOtp, otpMatches } from '../services/otp.js'
import { signToken } from '../services/token.js'
import { ApiError } from '../utils/ApiError.js'
import { asyncHandler } from '../utils/asyncHandler.js'
import { maskPhone, normalizeIndianMobile } from '../utils/phone.js'
import { ok } from '../utils/response.js'
import {
  validateLogin,
  validateOtpRequest,
  validateOtpVerify,
  validateRegister,
} from '../validators/auth.js'

const MAX_FAILED_ATTEMPTS = 5
const LOCK_MINUTES = 15

/** Public shape of an account. Never contains the password hash. */
function toUser(account) {
  return {
    id: String(account._id),
    name: account.name,
    email: account.email,
    phone: account.phone,
    role: account.role,
    designation: account.designation,
    citizenId: account.citizenId ?? null,
    isSample: Boolean(account.demo),
    hasPassword: true,
  }
}

function createSession(account) {
  const { token, expiresAt } = signToken({
    accountId: account._id,
    role: account.role,
    citizenId: account.citizenId ?? null,
    tokenVersion: account.tokenVersion ?? 0,
  })
  return { user: toUser(account), token, expiresAt }
}

/** Officer sign-up needs the access code; otherwise anyone could grant themselves the role. */
function assertOfficerCode(code) {
  if (!env.officerSignupCode) {
    throw ApiError.forbidden(
      'Officer accounts are created by the municipal administrator. Ask your supervisor for access.',
    )
  }
  if (!code || code !== env.officerSignupCode) {
    throw ApiError.validation([
      { field: 'officerCode', message: 'The officer access code is not correct.' },
    ])
  }
}

/** POST /api/auth/register */
export const register = asyncHandler(async (req, res) => {
  const input = validateRegister(req.body)
  if (input.role === 'officer') assertOfficerCode(input.officerCode)

  const duplicate = await Account.findOne({
    $or: [{ email: input.email }, { phone: input.phone }],
  }).select('email phone')

  if (duplicate) {
    const field = duplicate.email === input.email ? 'email' : 'phone'
    const message =
      field === 'email'
        ? 'An account already exists with this email address.'
        : 'An account already exists with this mobile number.'
    throw ApiError.conflict(message, [{ field, message }])
  }

  try {
    const account = await Account.create({
      name: input.name,
      email: input.email,
      phone: input.phone,
      passwordHash: await hashPassword(input.password),
      role: input.role,
      designation: input.role === 'officer' ? 'Municipal Officer' : undefined,
    })
    res.status(201).json(ok('Your account was created.', createSession(account)))
  } catch (error) {
    if (error?.code === 11000) {
      const field = error.keyPattern?.email ? 'email' : 'phone'
      const message =
        field === 'email'
          ? 'An account already exists with this email address.'
          : 'An account already exists with this mobile number.'
      throw ApiError.conflict(message, [{ field, message }])
    }
    throw error
  }
})

/** POST /api/auth/login */
export const login = asyncHandler(async (req, res) => {
  const { identifier, password } = validateLogin(req.body)

  const phone = normalizeIndianMobile(identifier)
  const account = await Account.findOne(
    phone ? { phone } : { email: identifier },
  ).select('+passwordHash')

  // Same message for an unknown account and a wrong password.
  const invalid = ApiError.unauthorized('The email or mobile number and password do not match.')

  if (!account || !account.active) throw invalid

  if (account.lockedUntil && account.lockedUntil.getTime() > Date.now()) {
    const minutes = Math.max(1, Math.ceil((account.lockedUntil.getTime() - Date.now()) / 60_000))
    throw ApiError.tooManyRequests(
      `Too many failed sign-in attempts. Try again in ${minutes} minute${minutes === 1 ? '' : 's'}.`,
    )
  }

  const matches = await verifyPassword(password, account.passwordHash)
  if (!matches) {
    account.failedAttempts = (account.failedAttempts ?? 0) + 1
    if (account.failedAttempts >= MAX_FAILED_ATTEMPTS) {
      account.lockedUntil = new Date(Date.now() + LOCK_MINUTES * 60_000)
      account.failedAttempts = 0
    }
    await account.save()
    throw invalid
  }

  account.failedAttempts = 0
  account.lockedUntil = undefined
  account.lastLoginAt = new Date()
  await account.save()

  res.json(ok('Signed in successfully.', createSession(account)))
})

/** GET /api/auth/me */
export const me = asyncHandler(async (req, res) => {
  res.json(
    ok('Session loaded.', {
      user: toUser(req.account),
      expiresAt: new Date(req.auth.exp * 1000).toISOString(),
    }),
  )
})

/** POST /api/auth/logout — bumps the token version, revoking every issued token. */
export const logout = asyncHandler(async (req, res) => {
  await Account.updateOne({ _id: req.account._id }, { $inc: { tokenVersion: 1 } })
  res.json(ok('You have been signed out.'))
})

/** POST /api/auth/otp/request */
export const requestOtp = asyncHandler(async (req, res) => {
  const { phone } = validateOtpRequest(req.body)

  const account = await Account.findOne({ phone, active: true }).select('phone')
  if (!account) {
    throw ApiError.notFound('No account is registered with this mobile number.')
  }

  // One active challenge per number: older codes stop working immediately.
  await OtpChallenge.deleteMany({ phone, consumedAt: null })

  const code = generateOtp()
  const challenge = await OtpChallenge.create({
    phone,
    codeHash: 'pending',
    expiresAt: new Date(Date.now() + OTP_EXPIRY_MINUTES * 60_000),
  })
  challenge.codeHash = hashOtp(String(challenge._id), code)
  await challenge.save()

  // Nothing is sent here: this build has no SMS provider. In development the
  // code is echoed so the flow can be tested; in production it is only logged
  // as a warning so a real gateway can be added without changing the API.
  if (env.otpDevEcho) {
    console.log(`[otp] development code for ${maskPhone(phone)}: ${code}`)
  } else {
    console.warn(`[otp] No SMS provider configured. A code was generated for ${maskPhone(phone)}.`)
  }

  res.status(201).json(
    ok('A one-time password was created for this number.', {
      challengeId: String(challenge._id),
      phone: maskPhone(phone),
      expiresAt: challenge.expiresAt.toISOString(),
      deliveryChannel: env.otpDevEcho ? 'development-echo' : 'sms',
      ...(env.otpDevEcho ? { devCode: code } : {}),
    }),
  )
})

/** POST /api/auth/otp/verify */
export const verifyOtp = asyncHandler(async (req, res) => {
  const { challengeId, code } = validateOtpVerify(req.body)

  const challenge = await OtpChallenge.findById(challengeId)
  if (!challenge || challenge.consumedAt) {
    throw ApiError.unauthorized('This code is no longer valid. Request a new one.')
  }
  if (challenge.expiresAt.getTime() <= Date.now()) {
    throw ApiError.unauthorized('This code has expired. Request a new one.')
  }
  if (challenge.attempts >= OTP_MAX_ATTEMPTS) {
    throw ApiError.tooManyRequests('Too many incorrect codes. Request a new one.')
  }

  if (!otpMatches(String(challenge._id), code, challenge.codeHash)) {
    challenge.attempts += 1
    await challenge.save()
    throw ApiError.unauthorized('That code is not correct. Check the SMS and try again.')
  }

  challenge.consumedAt = new Date()
  await challenge.save()

  const account = await Account.findOne({ phone: challenge.phone, active: true })
  if (!account) {
    throw ApiError.unauthorized('This account is not available. Contact support.')
  }

  account.lastLoginAt = new Date()
  await account.save()

  res.json(ok('Signed in with your mobile number.', createSession(account)))
})
