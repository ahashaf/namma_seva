import { API_ROUTES, IS_LIVE_API } from '../lib/api-config'
import { ApiError, apiRequest } from '../lib/http'
import { delay } from '../lib/mock-client'
import { SAMPLE_LPG, SAMPLE_RATION } from '../mocks/services'
import type { LpgConnection, RationInfo, ServiceRequest } from '../types'

/** GET /api/utilities/ration (local catalogue; the API does not store entitlements) */
export async function fetchRationInfo(): Promise<RationInfo> {
  return delay({ ...SAMPLE_RATION })
}

/** GET /api/utilities/lpg */
export async function fetchLpgInfo(): Promise<LpgConnection> {
  return delay({ ...SAMPLE_LPG })
}

function requireCitizenId(citizenId?: string): string {
  if (!citizenId) {
    throw new ApiError('Complete your profile before using this service.', 400, {
      citizenId: 'A citizen profile is required.',
    })
  }
  return citizenId
}

/** GET /api/utilities/requests?citizenId= */
export async function listServiceRequests(citizenId: string): Promise<ServiceRequest[]> {
  return apiRequest<ServiceRequest[]>(API_ROUTES.serviceRequests, { query: { citizenId } })
}

/** POST /api/utilities/lpg/bookings — creates a booking request. */
export async function bookCylinder(
  citizenId?: string,
  clientRequestId?: string,
): Promise<ServiceRequest> {
  if (IS_LIVE_API) {
    return apiRequest<ServiceRequest>(API_ROUTES.lpgBookings, {
      method: 'POST',
      body: { citizenId: requireCitizenId(citizenId), clientRequestId },
    })
  }

  const now = new Date().toISOString()
  return delay(
    {
      id: `req-${Date.now()}`,
      type: 'lpg-booking',
      title: 'LPG refill booking requested',
      status: 'requested',
      createdAt: now,
      details: 'Booking request created. The distributor will confirm your delivery slot.',
      amount: 905,
      reference: `LPG-${Math.floor(1000 + Math.random() * 8999)}`,
    },
    1100,
  )
}

/** POST /api/utilities/ration/issues — records a ration complaint. */
export async function reportRationIssue(
  description: string,
  citizenId?: string,
  clientRequestId?: string,
): Promise<ServiceRequest> {
  if (IS_LIVE_API) {
    return apiRequest<ServiceRequest>(API_ROUTES.rationIssues, {
      method: 'POST',
      body: {
        citizenId: requireCitizenId(citizenId),
        description: description.trim(),
        clientRequestId,
      },
    })
  }

  const now = new Date().toISOString()
  return delay(
    {
      id: `req-${Date.now()}`,
      type: 'ration-issue',
      title: 'Ration issue reported',
      status: 'open',
      createdAt: now,
      details: description.trim() || 'Ration issue reported from the citizen app.',
      reference: `RAT-${Math.floor(1000 + Math.random() * 8999)}`,
    },
    900,
  )
}
