import { API_ROUTES, IS_LIVE_API } from '../lib/api-config'
import { apiRequest } from '../lib/http'
import { normalizeIndianMobile } from '../lib/phone'
import type { CitizenProfile } from '../types'

/**
 * Saves the citizen profile to MongoDB and returns the stored record with its
 * real database id. In local mode the profile stays in the browser store.
 */
function toPayload(profile: Partial<CitizenProfile>) {
  const payload: Record<string, unknown> = {}
  if (profile.name !== undefined) payload.name = profile.name.trim()
  if (profile.phone !== undefined) payload.phone = normalizeIndianMobile(profile.phone) ?? profile.phone
  if (profile.age !== undefined) payload.age = profile.age === '' ? undefined : Number(profile.age)
  if (profile.gender !== undefined) payload.gender = profile.gender || undefined
  if (profile.state !== undefined) payload.state = profile.state || undefined
  if (profile.district !== undefined) payload.district = profile.district
  if (profile.dateOfBirth !== undefined) payload.dateOfBirth = profile.dateOfBirth
  if (profile.address !== undefined) payload.address = profile.address
  if (profile.pincode !== undefined) payload.pincode = profile.pincode
  if (profile.annualIncome !== undefined) payload.annualIncome = profile.annualIncome
  if (profile.aadhaarLast4 !== undefined) payload.aadhaarLast4 = profile.aadhaarLast4
  if (profile.familyDetails !== undefined) payload.familyDetails = profile.familyDetails
  if (profile.language !== undefined) payload.language = profile.language
  if (profile.household !== undefined) payload.household = profile.household
  if (profile.documents !== undefined) payload.documents = profile.documents
  if (profile.consent !== undefined) {
    payload.consent = {
      dataUseAccepted: profile.consent.dataUseAccepted,
      analyticsOptIn: profile.consent.analyticsOptIn,
      shareWithOfficer: profile.consent.shareWithOfficer,
    }
  }
  if (profile.accessibility !== undefined) payload.accessibility = profile.accessibility
  if (profile.notificationPrefs !== undefined) payload.notificationPrefs = profile.notificationPrefs
  return payload
}

/** POST /api/citizens */
export async function registerCitizen(profile: CitizenProfile): Promise<CitizenProfile> {
  if (!IS_LIVE_API) return { ...profile }
  const saved = await apiRequest<CitizenProfile>(API_ROUTES.citizens, {
    method: 'POST',
    body: toPayload({ ...profile, phone: normalizeIndianMobile(profile.phone) ?? profile.phone }),
  })
  return { ...profile, ...saved, onboardingComplete: true }
}

/** GET /api/citizens/:id */
export async function fetchCitizen(id: string): Promise<CitizenProfile> {
  return apiRequest<CitizenProfile>(API_ROUTES.citizen(id))
}

/** PATCH /api/citizens/:id */
export async function updateCitizenProfile(
  id: string,
  patch: Partial<CitizenProfile>,
): Promise<CitizenProfile> {
  const saved = await apiRequest<CitizenProfile>(API_ROUTES.citizen(id), {
    method: 'PATCH',
    body: toPayload(patch),
  })
  return saved
}
