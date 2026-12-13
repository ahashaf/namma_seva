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
  /** True only after the mobile number OTP was verified. */
  phoneVerified?: boolean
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
  /** Proof returned by POST /auth/phone/verify. Required by the server when
   * REQUIRE_PHONE_VERIFICATION is on. */
  phoneVerificationToken?: string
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
  deliveryChannel?: string
  /** True only when the server reports that the SMS gateway accepted it. */
  smsDelivered?: boolean
  resendAvailableAt?: string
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
