/**
 * Minimal fetch wrapper for the Namma Seva API.
 *
 * Every backend response has the shape `{ success, message, data?, errors? }`.
 * This unwraps `data` on success and throws an `ApiError` with a readable
 * message plus per-field messages on failure, so forms can highlight fields.
 *
 * When a session exists, its token is sent as `Authorization: Bearer …`. A 401
 * on a request that used a token clears the stored session and announces it, so
 * the app returns to the sign-in screen instead of showing stale data.
 */
import { clearStoredSession, readStoredToken } from './session-token'

export class ApiError extends Error {
  status: number
  fieldErrors: Record<string, string>

  constructor(message: string, status = 0, fieldErrors: Record<string, string> = {}) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.fieldErrors = fieldErrors
  }
}

interface Envelope<T> {
  success: boolean
  message?: string
  data?: T
  errors?: { field: string; message: string }[]
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE'
  body?: unknown
  query?: Record<string, string | undefined>
  timeoutMs?: number
}

const NETWORK_MESSAGE =
  'Could not reach the Namma Seva server. Check your connection and that the backend is running.'

export const SESSION_EXPIRED_EVENT = 'namma-seva:session-expired'

export async function apiRequest<T>(url: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, query, timeoutMs = 20_000 } = options

  let target = url
  if (query) {
    const params = new URLSearchParams()
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== '') params.set(key, value)
    }
    const text = params.toString()
    if (text) target = `${url}?${text}`
  }

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  const token = readStoredToken()

  let response: Response
  try {
    response = await fetch(target, {
      method,
      headers: {
        Accept: 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    })
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new ApiError('The server took too long to respond. Please try again.')
    }
    throw new ApiError(NETWORK_MESSAGE)
  } finally {
    clearTimeout(timer)
  }

  const payload = (await response.json().catch(() => null)) as Envelope<T> | null

  if (!response.ok || !payload || payload.success === false) {
    const fieldErrors: Record<string, string> = {}
    for (const item of payload?.errors ?? []) {
      if (!(item.field in fieldErrors)) fieldErrors[item.field] = item.message
    }

    // Only a request that carried a token can mean "the session has ended".
    if (response.status === 401 && token) {
      clearStoredSession()
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent(SESSION_EXPIRED_EVENT))
      }
    }

    throw new ApiError(
      payload?.message ?? `The server returned an unexpected response (${response.status}).`,
      response.status,
      fieldErrors,
    )
  }

  return payload.data as T
}
