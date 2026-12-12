import type { LpgConnection, RationInfo, ServiceRequest } from '../types'

const daysFromNow = (d: number) => new Date(Date.now() + d * 86400_000).toISOString()
const daysAgo = (d: number) => new Date(Date.now() - d * 86400_000).toISOString()

/** Service details for the preconfigured citizen sample account. */
export const SAMPLE_RATION: RationInfo = {
  cardNumberMasked: 'XXXX-XXXX-1193',
  cardType: 'Priority Household (PHH)',
  shop: {
    name: 'Anna Nagar Fair Price Shop No. 12',
    address: '2nd Main Road, Anna Nagar, Madurai — 625020',
    timings: 'Mon–Sat, 8:00 am – 1:00 pm',
    contact: '0452-000-0000',
  },
  monthlyEntitlement: [
    { item: 'Rice', quantity: '20 kg' },
    { item: 'Sugar', quantity: '1 kg' },
    { item: 'Toor dal', quantity: '2 kg' },
    { item: 'Fortified oil', quantity: '1 litre' },
  ],
  distributionStatus: 'ready',
  distributionMonth: 'November 2026',
  lastCollectedOn: daysAgo(32),
  reminderDate: daysFromNow(4),
  membersLinked: 4,
}

export const SAMPLE_LPG: LpgConnection = {
  connectionMasked: 'XXXX-XXXX-7734',
  provider: 'Bharatgas',
  consumerNumberMasked: 'XXXX-XXXX-2218',
  lastRefill: {
    id: 'refill-4410',
    bookedOn: daysAgo(34),
    deliveredOn: daysAgo(32),
    status: 'delivered',
    amount: 905,
    provider: 'Bharatgas',
  },
  estimatedNextRefill: daysFromNow(6),
  cylindersPerYear: 12,
  subsidyStatus: 'linked',
}

export const SAMPLE_SERVICE_REQUESTS: ServiceRequest[] = [
  {
    id: 'req-9001',
    type: 'lpg-booking',
    title: 'LPG refill booking — cylinder delivered',
    status: 'completed',
    createdAt: daysAgo(34),
    details: 'Delivered to Anna Nagar, Madurai.',
    amount: 905,
    reference: 'LPG-4410',
  },
  {
    id: 'req-9002',
    type: 'ration-issue',
    title: 'Ration shop opened late',
    status: 'acknowledged',
    createdAt: daysAgo(8),
    details: 'Reported that the fair price shop opened after 10 am.',
    reference: 'RAT-1125',
  },
]
