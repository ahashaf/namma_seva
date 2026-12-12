import type { Role } from '../types'

/**
 * Auth domain models.
 *
 * These types are the contract between the UI and the auth service. In live
 * mode the service calls the API (`POST /auth/…`); in local mode it uses the
 * bundled sample accounts. Either way, no screen needs to change.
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

export interface RegisterInput {
  name: string
  email: string
  phone: string
  password: string
  role: Role
  /** Required by the API only when an officer account is created. */
  officerCode?: string
}

export interface OtpChallenge {
  challengeId: string
  /** Masked, e.g. +91 ******0001. */
  phone: string
  expiresAt: string
  /** Present only when the API echoes the code (development). */
  devCode?: string
  deliveryChannel?: 'sms' | 'development-echo'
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
  | 'otp-not-configured'

export class AuthError extends Error {
  code: AuthErrorCode

  constructor(code: AuthErrorCode, message: string) {
    super(message)
    this.name = 'AuthError'
    this.code = code
  }
}

export const AUTH_TOKEN_STORAGE_KEY = 'namma-seva:session:v1'
export const AUTH_USERS_STORAGE_KEY = 'namma-seva:accounts:v1'
