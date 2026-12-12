import { GRIEVANCE_CATEGORIES, GRIEVANCE_STATUSES } from '../validators/constants.js'

const TIME_ZONE = 'Asia/Kolkata'
const DAY_MS = 86_400_000

const dayKey = (date) => new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE }).format(date) // YYYY-MM-DD
const dayLabel = (date) =>
  new Intl.DateTimeFormat('en-US', { timeZone: TIME_ZONE, weekday: 'short' }).format(date)

const resolvedAt = (grievance) => {
  const entry = [...(grievance.timeline ?? [])].reverse().find((item) => item.status === 'resolved')
  return new Date(entry?.at ?? grievance.updatedAt)
}

/**
 * Builds the officer dashboard numbers (matches the frontend's OfficerStats type)
 * from real grievance documents. Pure function: no database access.
 */
export function buildStats(grievances, now = new Date()) {
  const resolvedItems = grievances.filter((item) => item.status === 'resolved')

  const days = []
  for (let offset = 6; offset >= 0; offset -= 1) {
    const date = new Date(now.getTime() - offset * DAY_MS)
    days.push({ key: dayKey(date), day: dayLabel(date), submitted: 0, resolved: 0 })
  }
  const byKey = new Map(days.map((entry) => [entry.key, entry]))
  for (const item of grievances) {
    const created = byKey.get(dayKey(new Date(item.createdAt)))
    if (created) created.submitted += 1
  }
  for (const item of resolvedItems) {
    const done = byKey.get(dayKey(resolvedAt(item)))
    if (done) done.resolved += 1
  }

  const avgResolutionDays = resolvedItems.length
    ? Number(
        (
          resolvedItems.reduce(
            (sum, item) => sum + (resolvedAt(item).getTime() - new Date(item.createdAt).getTime()) / DAY_MS,
            0,
          ) / resolvedItems.length
        ).toFixed(1),
      )
    : 0

  return {
    total: grievances.length,
    open: grievances.length - resolvedItems.length,
    resolved: resolvedItems.length,
    highPriority: grievances.filter((item) => item.priority === 'high' && item.status !== 'resolved')
      .length,
    byCategory: GRIEVANCE_CATEGORIES.map((category) => ({
      category,
      count: grievances.filter((item) => item.category === category).length,
    })),
    byStatus: GRIEVANCE_STATUSES.map((status) => ({
      status,
      count: grievances.filter((item) => item.status === status).length,
    })),
    resolutionTrend: days.map(({ day, submitted, resolved }) => ({ day, submitted, resolved })),
    avgResolutionDays,
  }
}
