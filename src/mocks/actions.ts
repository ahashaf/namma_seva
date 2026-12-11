import type { ActionItem, AppNotification } from '../types'

const daysFromNow = (d: number) => new Date(Date.now() + d * 86400_000).toISOString()
const daysAgo = (d: number) => new Date(Date.now() - d * 86400_000).toISOString()
const hoursAgo = (h: number) => new Date(Date.now() - h * 3600_000).toISOString()

export const SEED_ACTIONS: ActionItem[] = [
  {
    id: 'act-1',
    title: 'Add your community certificate',
    description:
      'The Adi Dravidar Educational Assistance check needs a community certificate. Add it in the Document Hub.',
    category: 'document',
    priority: 'high',
    status: 'pending',
    dueDate: daysFromNow(7),
    to: '/app/documents',
    createdAt: daysAgo(1),
  },
  {
    id: 'act-2',
    title: 'Review PM Ujjwala application steps',
    description:
      'Your preliminary check looks positive. Read the four application steps before visiting the distributor.',
    category: 'benefit',
    priority: 'medium',
    status: 'in-progress',
    dueDate: daysFromNow(3),
    to: '/app/schemes/pm-ujjwala',
    createdAt: daysAgo(2),
  },
  {
    id: 'act-3',
    title: 'Charge your ration collection reminder',
    description:
      'November entitlement is ready at the fair price shop. Collect before the 25th to avoid the queue.',
    category: 'reminder',
    priority: 'medium',
    status: 'pending',
    dueDate: daysFromNow(4),
    to: '/app/services?tab=ration',
    createdAt: daysAgo(3),
  },
  {
    id: 'act-4',
    title: 'Book the next LPG refill',
    description: 'Your last cylinder is estimated to run out in about 6 days. Book a refill in demo mode.',
    category: 'service',
    priority: 'low',
    status: 'pending',
    dueDate: daysFromNow(6),
    to: '/app/services?tab=lpg',
    createdAt: daysAgo(2),
  },
  {
    id: 'act-5',
    title: 'Garbage complaint under review',
    description:
      'The ward desk is checking your photo and location. You can follow the timeline in My Activity.',
    category: 'grievance',
    priority: 'medium',
    status: 'in-progress',
    to: '/app/activity',
    createdAt: daysAgo(3),
  },
  {
    id: 'act-6',
    title: 'Check your Ayushman Bharat eligibility',
    description: 'Your income and household size may meet the preliminary demo criteria.',
    category: 'scheme',
    priority: 'low',
    status: 'done',
    completedAt: hoursAgo(30),
    to: '/app/schemes/pm-jay',
    createdAt: daysAgo(5),
  },
]

export const SEED_NOTIFICATIONS: AppNotification[] = [
  {
    id: 'ntf-1',
    title: 'New scheme recommendation',
    body: 'PM Ujjwala Yojana looks potentially eligible for your household. Review the checklist.',
    category: 'scheme',
    read: false,
    createdAt: hoursAgo(2),
    to: '/app/schemes/pm-ujjwala',
  },
  {
    id: 'ntf-2',
    title: 'Community certificate missing',
    body: 'One scheme needs your community certificate. Add it to complete the readiness check.',
    category: 'document',
    read: false,
    createdAt: hoursAgo(5),
    to: '/app/documents',
  },
  {
    id: 'ntf-3',
    title: 'Ration collection reminder',
    body: 'Your November entitlement is ready at the fair price shop in Anna Nagar.',
    category: 'service',
    read: false,
    createdAt: hoursAgo(20),
    to: '/app/services?tab=ration',
  },
  {
    id: 'ntf-4',
    title: 'Complaint NS-GRV-2418 is under review',
    body: 'The ward desk is validating the location of your garbage complaint.',
    category: 'grievance',
    read: true,
    createdAt: hoursAgo(26),
    to: '/app/activity',
  },
  {
    id: 'ntf-5',
    title: 'Street light complaint resolved',
    body: 'The electrical team marked NS-GRV-2367 as resolved. Confirm the fix or reopen it.',
    category: 'grievance',
    read: true,
    createdAt: hoursAgo(50),
    to: '/app/activity',
  },
  {
    id: 'ntf-6',
    title: 'Demo mode is on',
    body: 'All figures, references and transactions in Namma Seva are fictional demonstration data.',
    category: 'system',
    read: true,
    createdAt: hoursAgo(72),
  },
]
