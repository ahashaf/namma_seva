/**
 * Central API configuration.
 *
 * Two data modes are supported:
 * - `live` (default): accounts, profiles and records go through the
 *   Express/MongoDB API in `backend/`.
 * - `local`: bundled sample data only, for a demo with no server. This must be
 *   chosen explicitly, so a missing or misspelled variable can never make
 *   registration fall back to the browser.
 *
 * Configure with `VITE_API_MODE` (`live` or `local`). `VITE_USE_MOCK_API` is
 * still accepted (`true` selects local, `false` selects live). `VITE_API_BASE_URL`
 * defaults to `/api`, which the dev server proxies to `http://localhost:5000`
 * (see vite.config.ts). In production set it to the deployed API URL.
 */

export const API_BASE_URL: string =
  (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, '') ?? '/api'

const configuredMode = ((import.meta.env.VITE_API_MODE as string | undefined) ?? '').toLowerCase()
const legacyMockFlag = import.meta.env.VITE_USE_MOCK_API as string | undefined

export const API_MODE: 'live' | 'local' =
  configuredMode === 'local'
    ? 'local'
    : configuredMode === 'live'
      ? 'live'
      : legacyMockFlag === 'true'
        ? 'local'
        : 'live'

export const IS_LIVE_API = API_MODE === 'live'
/** Kept for callers that still read the original flag name. */
export const USE_MOCK_API = !IS_LIVE_API

/** Latency used by the local adapters to exercise loading states. */
export const LOCAL_LATENCY_MS = 650

/** The id the API reserves for the shared sample citizen (no stored profile). */
export const DEMO_CITIZEN_ID = 'citizen-demo'

/** True for ids the backend will accept: a Mongo ObjectId or the demo id. */
export function isBackendCitizenId(id: string | undefined | null) {
  return typeof id === 'string' && (id === DEMO_CITIZEN_ID || /^[a-f0-9]{24}$/i.test(id))
}

export const API_ROUTES = {
  health: `${API_BASE_URL}/health`,
  register: `${API_BASE_URL}/auth/register`,
  login: `${API_BASE_URL}/auth/login`,
  logout: `${API_BASE_URL}/auth/logout`,
  me: `${API_BASE_URL}/auth/me`,
  otpRequest: `${API_BASE_URL}/auth/otp/request`,
  otpVerify: `${API_BASE_URL}/auth/otp/verify`,
  phoneOtpRequest: `${API_BASE_URL}/auth/phone/request`,
  phoneOtpVerify: `${API_BASE_URL}/auth/phone/verify`,
  documents: `${API_BASE_URL}/documents`,
  document: (id: string) => `${API_BASE_URL}/documents/${id}`,
  documentFile: (id: string) => `${API_BASE_URL}/documents/${id}/file`,
  schemeRecommendations: `${API_BASE_URL}/schemes/recommendations`,
  citizens: `${API_BASE_URL}/citizens`,
  citizen: (id: string) => `${API_BASE_URL}/citizens/${id}`,
  grievances: `${API_BASE_URL}/grievances`,
  grievanceStats: `${API_BASE_URL}/grievances/stats`,
  grievance: (id: string) => `${API_BASE_URL}/grievances/${id}`,
  grievanceStatus: (id: string) => `${API_BASE_URL}/grievances/${id}/status`,
  lpgBookings: `${API_BASE_URL}/utilities/lpg/bookings`,
  rationIssues: `${API_BASE_URL}/utilities/ration/issues`,
  serviceRequests: `${API_BASE_URL}/utilities/requests`,
  assistant: `${API_BASE_URL}/assistant`,
  recommendations: `${API_BASE_URL}/recommendations`,
  schemes: `${API_BASE_URL}/schemes`,
  scheme: (id: string) => `${API_BASE_URL}/schemes/${id}`,
  eligibilityCheck: `${API_BASE_URL}/eligibility/check`,
  documentReadiness: `${API_BASE_URL}/documents/readiness`,
  documentStatus: (id: string) => `${API_BASE_URL}/documents/${id}/status`,
  application: (schemeId: string) => `${API_BASE_URL}/applications/${schemeId}`,
  applicationDocuments: (schemeId: string) => `${API_BASE_URL}/applications/${schemeId}/documents`,
  applicationSubmit: (schemeId: string) => `${API_BASE_URL}/applications/${schemeId}/submit`,
  officerDocuments: `${API_BASE_URL}/officer/documents`,
  civicAnalyze: `${API_BASE_URL}/civic/analyze`,
  actions: `${API_BASE_URL}/actions`,
} as const
