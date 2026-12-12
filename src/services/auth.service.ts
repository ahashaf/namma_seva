import {
  AUTH_TOKEN_STORAGE_KEY,
  AUTH_USERS_STORAGE_KEY,
  AuthError,
  type AuthSession,
  type AuthUser,
  type LoginCredentials,
  type OtpChallenge,
  type RegisterInput,
} from '../auth/types'
import { normalizeIdentifier, normalizePhone, validateEmail, validatePassword, validatePhone } from '../auth/validation'

/**
 * Centralised authentication service.
 *
 * This is the ONLY place that knows how credentials are checked. Today it runs
 * against a local account store so the interface can be reviewed without a
 * backend. When the API is ready, replace the bodies below with `fetch` calls
 * (endpoints are already grouped here) and every screen keeps working.
 *
 * Planned endpoints:
 *   POST /auth/login          email/phone + password
 *   POST /auth/register       create an account
 *   POST /auth/logout         revoke the session
 *   POST /auth/otp/request    send an OTP to a phone number
 *   POST /auth/otp/verify     exchange an OTP for a session
 */

interface StoredAccount extends AuthUser {
  /** Salted SHA-256 digest. Never a raw password, even in the mock. */
  passwordHash: string
}

const SESSION_LATENCY_MS = 450
const PASSWORD_SALT = 'namma-seva-local-v1'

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

function delay(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

/** Small non-cryptographic fallback for browsers without Web Crypto. */
function fallbackHash(value: string) {
  let hash = 5381
  for (let index = 0; index < value.length; index += 1) {
    hash = (hash * 33) ^ value.charCodeAt(index)
  }
  return `fallback-${(hash >>> 0).toString(16)}`
}

async function hashPassword(password: string) {
  const value = `${PASSWORD_SALT}:${password}`
  if (typeof crypto === 'undefined' || !crypto.subtle) return fallbackHash(value)
  const bytes = new TextEncoder().encode(value)
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('')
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
  const { passwordHash: _passwordHash, ...user } = account as StoredAccount & { password?: string }
  return user
}

function readAccounts(): StoredAccount[] {
  return readJson<StoredAccount[]>(AUTH_USERS_STORAGE_KEY, [])
}

function readSampleAccounts(): StoredAccount[] {
  // Sample accounts always resolve, even if storage was cleared.
  return SAMPLE_ACCOUNTS.map(({ password: _password, ...account }) => ({
    ...account,
    passwordHash: account.passwordHash,
  }))
}

function createToken() {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return `local.${crypto.randomUUID()}`
  return `local.${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`
}

function createSession(user: AuthUser): AuthSession {
  return { user, token: createToken(), issuedAt: new Date().toISOString() }
}

function persistSession(session: AuthSession) {
  writeJson(AUTH_TOKEN_STORAGE_KEY, session)
}

function findAccount(identifier: string) {
  const value = normalizeIdentifier(identifier)
  const phone = normalizePhone(identifier)
  const accounts = [...readSampleAccounts(), ...readAccounts()]
  return accounts.find(
    (account) =>
      account.email.toLowerCase() === value || (phone.length === 10 && account.phone === phone),
  )
}

export const authService = {
  /** Restores the session persisted by the last successful login. */
  getSession(): AuthSession | null {
    const session = readJson<AuthSession | null>(AUTH_TOKEN_STORAGE_KEY, null)
    if (!session?.user?.id || !session.user.role) return null
    return session
  },

  async login({ identifier, password }: LoginCredentials): Promise<AuthSession> {
    await delay(SESSION_LATENCY_MS)

    if (!identifier.trim() || !password) {
      throw new AuthError('validation', 'Enter your email or mobile number and your password.')
    }

    const account = findAccount(identifier)
    if (!account) {
      throw new AuthError('invalid-credentials', 'No account found for those details.')
    }

    const digest = await hashPassword(password)
    const isSample = SAMPLE_ACCOUNTS.some((sample) => sample.id === account.id)
    const expected = isSample
      ? SAMPLE_ACCOUNTS.find((sample) => sample.id === account.id)?.password
      : account.passwordHash

    const matches = isSample ? password === expected : digest === expected
    if (!matches) {
      throw new AuthError('invalid-credentials', 'That password is incorrect. Please try again.')
    }

    const session = createSession(toUser(account))
    persistSession(session)
    return session
  },

  async register(input: RegisterInput): Promise<AuthSession> {
    await delay(SESSION_LATENCY_MS)

    const emailError = validateEmail(input.email)
    const phoneError = validatePhone(input.phone)
    const passwordError = validatePassword(input.password)
    if (emailError || phoneError || passwordError) {
      throw new AuthError('validation', emailError ?? phoneError ?? passwordError ?? 'Check your details.')
    }

    const email = input.email.trim().toLowerCase()
    const phone = normalizePhone(input.phone)
    const existing = [...readSampleAccounts(), ...readAccounts()]

    if (existing.some((account) => account.email.toLowerCase() === email)) {
      throw new AuthError('email-taken', 'An account already exists with this email address.')
    }
    if (existing.some((account) => account.phone === phone)) {
      throw new AuthError('phone-taken', 'An account already exists with this mobile number.')
    }

    const account: StoredAccount = {
      id: `usr-${Date.now().toString(36)}`,
      name: input.name.trim(),
      email,
      phone,
      role: input.role,
      designation: input.role === 'officer' ? 'Municipal Officer' : undefined,
      isSample: false,
      passwordHash: await hashPassword(input.password),
    }

    writeJson(AUTH_USERS_STORAGE_KEY, [...readAccounts(), account])
    const session = createSession(toUser(account))
    persistSession(session)
    return session
  },

  async logout(): Promise<void> {
    await delay(120)
    try {
      window.localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY)
    } catch {
      // Nothing to clear when storage is unavailable.
    }
  },

  /**
   * Extension point: phone OTP sign-in.
   * Wire this to POST /auth/otp/request when the backend is available. The
   * screen in `Login.tsx` already has a place for the OTP step.
   */
  async requestOTP(phone: string): Promise<OtpChallenge> {
    await delay(200)
    if (!phone.trim()) throw new AuthError('validation', 'Enter your mobile number.')
    throw new AuthError(
      'otp-not-configured',
      'Phone OTP sign-in is not enabled on this environment yet.',
    )
  },

  /** Extension point: verify the OTP and return a session. */
  async verifyOTP(_input: { challengeId: string; code: string }): Promise<AuthSession> {
    await delay(200)
    throw new AuthError(
      'otp-not-configured',
      'Phone OTP verification is not enabled on this environment yet.',
    )
  },
}

export type AuthService = typeof authService
