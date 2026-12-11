/**
 * Central API configuration.
 *
 * Every feature talks to a typed service adapter (see src/services). Each adapter
 * currently resolves local mock data, but keeps the same signature and route it
 * will have when the backend exists, so swapping in `fetch` needs no UI changes.
 *
 * Set VITE_API_BASE_URL and VITE_USE_MOCK_API=false when the backend is ready.
 */
export const API_BASE_URL: string =
  (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? '/api'

export const USE_MOCK_API: boolean =
  (import.meta.env.VITE_USE_MOCK_API as string | undefined) !== 'false'

/** Latency used by the mock adapters to exercise loading states. */
export const MOCK_LATENCY_MS = 650

export const API_ROUTES = {
  assistant: `${API_BASE_URL}/assistant`,
  schemes: `${API_BASE_URL}/schemes`,
  scheme: (id: string) => `${API_BASE_URL}/schemes/${id}`,
  eligibilityCheck: `${API_BASE_URL}/eligibility/check`,
  documentReadiness: `${API_BASE_URL}/documents/readiness`,
  civicAnalyze: `${API_BASE_URL}/civic/analyze`,
  grievances: `${API_BASE_URL}/grievances`,
  grievance: (id: string) => `${API_BASE_URL}/grievances/${id}`,
  grievanceStatus: (id: string) => `${API_BASE_URL}/grievances/${id}/status`,
  actions: `${API_BASE_URL}/actions`,
} as const

export const MOCK_API_NOTICE =
  'Demo mode: this response comes from a local mock adapter, not a government system.'
