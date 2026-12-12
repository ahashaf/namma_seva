import { AUTH_TOKEN_STORAGE_KEY } from '../auth/types'

/**
 * Reads the persisted session. Kept in its own module so the HTTP client can
 * attach the token without importing the auth store (which would be circular).
 */
interface PersistedSession {
  token?: string
  user?: { id?: string }
}

function readSession(): PersistedSession | null {
  try {
    const raw = window.localStorage.getItem(AUTH_TOKEN_STORAGE_KEY)
    return raw ? (JSON.parse(raw) as PersistedSession) : null
  } catch {
    return null
  }
}

export function readStoredToken(): string | null {
  const token = readSession()?.token
  return typeof token === 'string' && token.length > 0 ? token : null
}

export function clearStoredSession(): void {
  try {
    window.localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY)
  } catch {
    // Storage can be disabled; the in-memory session is cleared by the store.
  }
}
