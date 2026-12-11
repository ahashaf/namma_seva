import { delay } from '../lib/mock-client'
import { DEMO_LPG, DEMO_RATION } from '../mocks/services'
import type { LpgConnection, RationInfo, ServiceRequest } from '../types'

/** GET /api/utilities/ration */
export async function fetchRationInfo(): Promise<RationInfo> {
  return delay({ ...DEMO_RATION })
}

/** GET /api/utilities/lpg */
export async function fetchLpgInfo(): Promise<LpgConnection> {
  return delay({ ...DEMO_LPG })
}

/** POST /api/utilities/lpg/bookings — simulated booking only. */
export async function bookCylinder(): Promise<ServiceRequest> {
  const now = new Date().toISOString()
  return delay(
    {
      id: `req-${Date.now()}`,
      type: 'lpg-booking',
      title: 'LPG refill booking requested',
      status: 'requested',
      createdAt: now,
      details:
        'Demo booking sent to the provider. No real order is placed and no payment is collected.',
      amount: 905,
      reference: `LPG-${Math.floor(1000 + Math.random() * 8999)}`,
    },
    1100,
  )
}

/** POST /api/utilities/ration/issues — simulated ration complaint. */
export async function reportRationIssue(description: string): Promise<ServiceRequest> {
  const now = new Date().toISOString()
  return delay(
    {
      id: `req-${Date.now()}`,
      type: 'ration-issue',
      title: 'Ration issue reported',
      status: 'open',
      createdAt: now,
      details: description.trim() || 'Ration issue reported from the citizen app (demo).',
      reference: `RAT-${Math.floor(1000 + Math.random() * 8999)}`,
    },
    900,
  )
}
