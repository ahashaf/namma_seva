import type { Role } from '../types'

/**
 * Auth domain models.
 *
 * These types are the contract between the UI and the auth service. In live
 * mode (the default) the service calls the API (`POST /auth/…`); the explicit
 * local demo mode only accepts the bundled sample accounts. No screen needs to
 * change.
 */

export interface AuthUser {
  id: string
  name: string
  email: string
  phone: string
  role: Role
  /** Job title shown in the officer console. */
  designation?: string
  /** True only for the two bundled sample accounts. */
  isSample: boolean
  /** The citizen profile linked to this account, when one exists. */
  citizenId?: string | null
  /** Registration answers, used to prefill the profile without asking again. */
  aadhaarLast4?: string
  annualFamilyIncome?: number
  familyMembers?: number
  earningMembers?: number
  incomeSource?: IncomeSource
}

export interface AuthSession {
  user: AuthUser
  token: string
  issuedAt: string
  /** Set by the API; local sessions do not expire. */
  expiresAt?: string
}

export interface LoginCredentials {
  /** Email address or 10-digit mobile number. */
  identifier: string
  password: string
}

export type IncomeSource =
  | 'salaried'
  | 'daily-wage'
  | 'agriculture'
  | 'business'
  | 'pension'
  | 'other'

export interface RegisterInput {
  name: string
  email: string
  phone: string
  password: string
  /** 12-digit Aadhaar number. The API stores only the last four digits. */
  aadhaarNumber: string
  annualFamilyIncome: number
  familyMembers: number
  earningMembers?: number
  incomeSource: IncomeSource
  role: Role
  /** Required by the API only when an officer account is created. */
  officerCode?: string
}

export type AuthErrorCode =
  | 'invalid-credentials'
  | 'email-taken'
  | 'phone-taken'
  | 'validation'
  | 'forbidden'
  | 'rate-limited'
  | 'server'
  | 'network'

export class AuthError extends Error {
  code: AuthErrorCode

  constructor(code: AuthErrorCode, message: string) {
    super(message)
    this.name = 'AuthError'
    this.code = code
  }
}

export const AUTH_TOKEN_STORAGE_KEY = 'namma-seva:session:v1'
