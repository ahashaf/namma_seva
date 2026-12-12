import type { Role } from '../types'

/**
 * Auth domain models.
 *
 * These types are the contract between the UI and the auth service. The current
 * implementation is a local mock (see `src/services/auth.service.ts`), but the
 * shapes are deliberately backend-shaped so a real API can replace it without
 * touching any screen.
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
}

export interface AuthSession {
  user: AuthUser
  token: string
  issuedAt: string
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
}

export interface OtpChallenge {
  challengeId: string
  phone: string
  expiresAt: string
}

export type AuthErrorCode =
  | 'invalid-credentials'
  | 'email-taken'
  | 'phone-taken'
  | 'validation'
  | 'otp-not-configured'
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
export const AUTH_USERS_STORAGE_KEY = 'namma-seva:accounts:v1'
