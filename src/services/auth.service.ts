import {
  AUTH_TOKEN_STORAGE_KEY,
  AuthError,
  type AuthErrorCode,
  type AuthSession,
  type AuthUser,
  type LoginCredentials,
  type OtpChallenge,
  type RegisterInput,
} from '../auth/types'
import { normalizeIdentifier, normalizePhone, validateEmail, validatePassword, validatePhone } from '../auth/validation'
import { API_ROUTES, IS_LIVE_API } from '../lib/api-config'
import { ApiError, apiRequest } from '../lib/http'

/**
 * Centralised authentication service — the only module that knows how
 * credentials are checked.
 *
 * - live mode (default): calls the Express API, which stores accounts in
 *   MongoDB, hashes passwords with scrypt and issues signed tokens. Registration
 *   is always persisted by the API; there is no browser-only fallback.
 * - local mode (explicit `VITE_API_MODE=local`): checks the bundled sample
 *   accounts in the browser. This demo mode cannot create accounts.
 *
 * Endpoints used in live mode:
 *   POST /auth/register      create an account
 *   POST /auth/login         email/phone + password
 *   POST /auth/logout        revoke the token (server-side version bump)
 *   GET  /auth/me            restore the session
 *   POST /auth/otp/request   create an OTP challenge for a phone number
 *   POST /auth/otp/verify    exchange the OTP for a session
 */

interface StoredAccount extends AuthUser {
  /** Only used by the local sample accounts; API accounts never carry a hash here. */
  passwordHash: string
}

interface ApiSession {
  user: {
    id: string
    name: string
    email: string
    phone: string
    role: string
    designation?: string
    citizenId?: string | null
    isSample?: boolean
    phoneVerified?: boolean
  }
  token: string
  expiresAt: string
}

const SESSION_LATENCY_MS = 450

/** The two sample accounts kept for reviewing the citizen and officer journeys. */
const SAMPLE_ACCOUNTS: ReadonlyArray<StoredAccount & { password: string }> = [
  {
    id: 'usr-citizen-sample',
    name: 'Kavitha Raman',
    email: 'citizen@nammaseva.in',
    phone: '9000000001',
    role: 'citizen',
    isSample: true,
    password: 'Citizen@123',
    passwordHash: '',
  },
  {
    id: 'usr-officer-sample',
    name: 'Arun Prakash',
    email: 'officer@nammaseva.in',
    phone: '9000000002',
    role: 'officer',
    designation: 'Municipal Officer · Ward 12',
    isSample: true,
    password: 'Officer@123',
    passwordHash: '',
  },
]

export const SAMPLE_CREDENTIALS = SAMPLE_ACCOUNTS.map((account) => ({
  role: account.role,
  label: account.role === 'officer' ? 'Municipal officer' : 'Citizen',
  identifier: account.email,
  phone: account.phone,
  password: account.password,
  name: account.name,
}))

/** OTP sign-in needs a server that can verify the code. */
export const OTP_SUPPORTED = IS_LIVE_API

function delay(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback
  }
}

function writeJson(key: string, value: unknown) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Storage can be disabled or full; the session simply stays in memory.
  }
}

function toUser(account: StoredAccount): AuthUser {
  // Strip both the hash and the demo password; neither may reach a screen.
  const { passwordHash: _passwordHash, password: _password, ...user } = account as StoredAccount & {
    password?: string
  }
  return user
}

function createToken() {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return `local.${crypto.randomUUID()}`
  return `local.${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`
}

function createSession(user: AuthUser, token = createToken(), expiresAt?: string): AuthSession {
  return { user, token, issuedAt: new Date().toISOString(), ...(expiresAt ? { expiresAt } : {}) }
}

function persistSession(session: AuthSession) {
  writeJson(AUTH_TOKEN_STORAGE_KEY, session)
}

function findAccount(identifier: string) {
  const value = normalizeIdentifier(identifier)
  const phone = normalizePhone(identifier)
  return SAMPLE_ACCOUNTS.find(
    (account) =>
      account.email.toLowerCase() === value || (phone.length === 10 && account.phone === phone),
  )
}

/** Maps API failures to the typed errors the screens already understand. */
function toAuthError(error: unknown): AuthError {
  if (error instanceof ApiError) {
    const status = error.status
    let code: AuthErrorCode = 'server'
    if (status === 0) code = 'network'
    else if (status === 401) code = 'invalid-credentials'
    else if (status === 403) code = 'forbidden'
    else if (status === 409) code = /mobile|phone/i.test(error.message) ? 'phone-taken' : 'email-taken'
    else if (status === 429) code = 'rate-limited'
    else if (status === 400) code = 'validation'
    return new AuthError(code, error.message)
  }
  if (error instanceof AuthError) return error
  return new AuthError('network', error instanceof Error ? error.message : 'Something went wrong.')
}

function fromApiSession(payload: ApiSession): AuthSession {
  const user: AuthUser = {
    id: payload.user.id,
    name: payload.user.name,
    email: payload.user.email,
    phone: payload.user.phone,
    role: payload.user.role === 'officer' ? 'officer' : 'citizen',
    designation: payload.user.designation,
    isSample: Boolean(payload.user.isSample),
    citizenId: payload.user.citizenId ?? null,
    phoneVerified: Boolean(payload.user.phoneVerified),
  }
  return { user, token: payload.token, issuedAt: new Date().toISOString(), expiresAt: payload.expiresAt }
}

export const authService = {
  /** Restores the session persisted by the last successful login. */
  getSession(): AuthSession | null {
    const session = readJson<AuthSession | null>(AUTH_TOKEN_STORAGE_KEY, null)
    if (!session?.user?.id || !session.user.role || !session.token) return null

    // The API issues expiring tokens; a stale one is dropped instead of shown.
    if (session.expiresAt && new Date(session.expiresAt).getTime() <= Date.now()) {
      try {
        window.localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY)
      } catch {
        // Nothing else to do.
      }
      return null
    }
    return session
  },

  async login({ identifier, password }: LoginCredentials): Promise<AuthSession> {
    if (IS_LIVE_API) {
      if (!identifier.trim() || !password) {
        throw new AuthError('validation', 'Enter your email or mobile number and your password.')
      }
      try {
        const payload = await apiRequest<ApiSession>(API_ROUTES.login, {
          method: 'POST',
          body: { identifier, password },
        })
        const session = fromApiSession(payload)
        persistSession(session)
        return session
      } catch (error) {
        throw toAuthError(error)
      }
    }

    await delay(SESSION_LATENCY_MS)

    if (!identifier.trim() || !password) {
      throw new AuthError('validation', 'Enter your email or mobile number and your password.')
    }

    const account = findAccount(identifier)
    if (!account) {
      throw new AuthError('invalid-credentials', 'No account found for those details.')
    }

    // Local mode only has the bundled sample accounts; they never persist.
    if (password !== account.password) {
      throw new AuthError('invalid-credentials', 'That password is incorrect. Please try again.')
    }

    const session = createSession(toUser(account))
    persistSession(session)
    return session
  },

  async register(input: RegisterInput): Promise<AuthSession> {
    const emailError = validateEmail(input.email)
    const phoneError = validatePhone(input.phone)
    const passwordError = validatePassword(input.password)
    if (emailError || phoneError || passwordError) {
      throw new AuthError('validation', emailError ?? phoneError ?? passwordError ?? 'Check your details.')
    }

    // The account is always created by the API and saved in MongoDB. The UI
    // shows success only after this call returns a session.
    try {
      const payload = await apiRequest<ApiSession>(API_ROUTES.register, {
        method: 'POST',
        body: {
          name: input.name.trim(),
          email: input.email.trim(),
          phone: normalizePhone(input.phone),
          password: input.password,
          role: input.role,
          officerCode: input.officerCode,
          phoneVerificationToken: input.phoneVerificationToken,
        },
      })
      const session = fromApiSession(payload)
      persistSession(session)
      return session
    } catch (error) {
      throw toAuthError(error)
    }
  },

  async logout(): Promise<void> {
    if (IS_LIVE_API) {
      // Best effort: the local session is cleared even if the server is unreachable.
      try {
        await apiRequest<unknown>(API_ROUTES.logout, { method: 'POST' })
      } catch {
        // Ignored on purpose.
      }
    } else {
      await delay(120)
    }
    try {
      window.localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY)
    } catch {
      // Nothing to clear when storage is unavailable.
    }
  },

  /**
   * Phone OTP sign-in. Works in live mode, where the API creates the challenge
   * and checks the code. Local mode has no server to send or check a code.
   */
  async requestOTP(phone: string): Promise<OtpChallenge> {
    if (!phone.trim()) throw new AuthError('validation', 'Enter your mobile number.')
    if (!OTP_SUPPORTED) {
      throw new AuthError(
        'otp-not-configured',
        'Phone OTP sign-in needs the Namma Seva API. Start the backend and set VITE_API_MODE=live.',
      )
    }
    try {
      return await apiRequest<OtpChallenge>(API_ROUTES.otpRequest, {
        method: 'POST',
        body: { phone },
      })
    } catch (error) {
      throw toAuthError(error)
    }
  },

  /**
   * Registration/profile phone verification. Creates a code for a number that
   * may not have an account yet. The response says whether an SMS was actually
   * sent (`smsDelivered`), so the screen never claims a false delivery.
   */
  async requestPhoneVerification(phone: string): Promise<OtpChallenge> {
    if (!phone.trim()) throw new AuthError('validation', 'Enter your mobile number.')
    if (!OTP_SUPPORTED) {
      throw new AuthError('otp-not-configured', 'Mobile verification needs the Namma Seva API.')
    }
    try {
      return await apiRequest<OtpChallenge>(API_ROUTES.phoneOtpRequest, {
        method: 'POST',
        body: { phone },
      })
    } catch (error) {
      throw toAuthError(error)
    }
  },

  /** Checks the code and returns the short-lived registration proof. */
  async verifyPhoneVerification(input: {
    challengeId: string
    code: string
  }): Promise<{ phone: string; verified: boolean; phoneVerificationToken: string }> {
    if (!OTP_SUPPORTED) {
      throw new AuthError('otp-not-configured', 'Mobile verification is not available in local mode.')
    }
    try {
      return await apiRequest(API_ROUTES.phoneOtpVerify, { method: 'POST', body: input })
    } catch (error) {
      throw toAuthError(error)
    }
  },

  /** Verifies the OTP and returns a signed-in session. */
  async verifyOTP(input: { challengeId: string; code: string }): Promise<AuthSession> {
    if (!OTP_SUPPORTED) {
      throw new AuthError('otp-not-configured', 'Phone OTP sign-in is not available in local mode.')
    }
    try {
      const payload = await apiRequest<ApiSession>(API_ROUTES.otpVerify, {
        method: 'POST',
        body: input,
      })
      const session = fromApiSession(payload)
      persistSession(session)
      return session
    } catch (error) {
      throw toAuthError(error)
    }
  },
}

export type AuthService = typeof authService
