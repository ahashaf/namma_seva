/**
 * Minimal fetch wrapper for the Namma Seva API.
 *
 * Every backend response has the shape `{ success, message, data?, errors? }`.
 * This unwraps `data` on success and throws an `ApiError` with a readable
 * message plus per-field messages on failure, so forms can highlight fields.
 */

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
  method?: 'GET' | 'POST' | 'PATCH'
  body?: unknown
  query?: Record<string, string | undefined>
  timeoutMs?: number
}

const NETWORK_MESSAGE =
  'Could not reach the Namma Seva server. Check your connection and that the backend is running.'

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

  let response: Response
  try {
    response = await fetch(target, {
      method,
      headers: {
        Accept: 'application/json',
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
    throw new ApiError(
      payload?.message ?? `The server returned an unexpected response (${response.status}).`,
      response.status,
      fieldErrors,
    )
  }

  return payload.data as T
}
