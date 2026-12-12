import { create } from 'zustand'
import { authService } from '../services/auth.service'
import { AuthError, type AuthSession, type LoginCredentials, type OtpChallenge, type RegisterInput } from '../auth/types'

interface AuthState {
  session: AuthSession | null
  status: 'idle' | 'authenticating'
  error: string | null
  login: (credentials: LoginCredentials) => Promise<AuthSession>
  register: (input: RegisterInput) => Promise<AuthSession>
  logout: () => Promise<void>
  /** Drops the session locally, for an expired token. */
  expireSession: () => void
  requestOTP: (phone: string) => Promise<OtpChallenge>
  verifyOTP: (input: { challengeId: string; code: string }) => Promise<AuthSession>
  clearError: () => void
}

function messageOf(error: unknown) {
  if (error instanceof AuthError) return error.message
  if (error instanceof Error) return error.message
  return 'Something went wrong. Please try again.'
}

/**
 * Auth state for the whole app. Every screen reads the session from here, so
 * switching to a real backend only means changing `authService`.
 */
export const useAuthStore = create<AuthState>()((set) => ({
  session: authService.getSession(),
  status: 'idle',
  error: null,

  login: async (credentials) => {
    set({ status: 'authenticating', error: null })
    try {
      const session = await authService.login(credentials)
      set({ session, status: 'idle' })
      return session
    } catch (error) {
      const message = messageOf(error)
      set({ status: 'idle', error: message })
      throw error
    }
  },

  register: async (input) => {
    set({ status: 'authenticating', error: null })
    try {
      const session = await authService.register(input)
      set({ session, status: 'idle' })
      return session
    } catch (error) {
      const message = messageOf(error)
      set({ status: 'idle', error: message })
      throw error
    }
  },

  logout: async () => {
    await authService.logout()
    set({ session: null, error: null, status: 'idle' })
  },

  expireSession: () => set({ session: null, error: null, status: 'idle' }),

  requestOTP: async (phone) => {
    set({ status: 'authenticating', error: null })
    try {
      return await authService.requestOTP(phone)
    } catch (error) {
      set({ status: 'idle', error: messageOf(error) })
      throw error
    }
  },

  verifyOTP: async (input) => {
    set({ status: 'authenticating', error: null })
    try {
      const session = await authService.verifyOTP(input)
      set({ session, status: 'idle' })
      return session
    } catch (error) {
      set({ status: 'idle', error: messageOf(error) })
      throw error
    }
  },

  clearError: () => set({ error: null }),
}))

/** Where a signed-in user belongs after login, based on role and profile state. */
export function landingPathFor(
  session: AuthSession,
  options: { profileComplete?: boolean } = {},
) {
  if (session.user.role === 'officer') return '/officer'
  return options.profileComplete ? '/app/dashboard' : '/onboarding'
}
