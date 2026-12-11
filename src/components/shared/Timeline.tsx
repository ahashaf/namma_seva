import { Check, Circle, Clock } from 'lucide-react'
import { GRIEVANCE_STATUS_LABELS, GRIEVANCE_STATUS_ORDER } from '../../mocks/grievances'
import { formatDateTime } from '../../lib/utils'
import type { GrievanceStatus, GrievanceTimelineEntry } from '../../types'
import { cn } from '../../lib/utils'

/**
 * Visual status timeline. Shows the five standard stages and marks the current
 * one, with the audit entries underneath.
 */
export function StatusTimeline({
  status,
  timeline,
}: {
  status: GrievanceStatus
  timeline: GrievanceTimelineEntry[]
}) {
  const currentIndex = GRIEVANCE_STATUS_ORDER.indexOf(status)

  return (
    <div>
      <ol className="flex flex-col gap-0 sm:flex-row sm:items-start sm:justify-between">
        {GRIEVANCE_STATUS_ORDER.map((step, index) => {
          const done = index < currentIndex || status === 'resolved'
          const active = index === currentIndex && status !== 'resolved'
          return (
            <li key={step} className="relative flex flex-1 gap-3 sm:flex-col sm:gap-2">
              {index < GRIEVANCE_STATUS_ORDER.length - 1 ? (
                <span
                  aria-hidden="true"
                  className={cn(
                    'absolute left-[11px] top-6 h-full w-0.5 sm:left-6 sm:top-[11px] sm:h-0.5 sm:w-full',
                    done ? 'bg-emeraldteal-600' : 'bg-ink-900/15',
                  )}
                />
              ) : null}
              <span
                className={cn(
                  'relative z-10 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2',
                  done
                    ? 'border-emeraldteal-600 bg-emeraldteal-600 text-white'
                    : active
                      ? 'border-amber-500 bg-amber-50 text-amber-700'
                      : 'border-ink-900/20 bg-white text-ink-400',
                )}
              >
                {done ? (
                  <Check className="h-3 w-3" strokeWidth={3} />
                ) : active ? (
                  <Clock className="h-3 w-3" />
                ) : (
                  <Circle className="h-2 w-2 fill-current" />
                )}
              </span>
              <span className="pb-5 sm:pb-0">
                <span
                  className={cn(
                    'block text-xs font-semibold',
                    done || active ? 'text-ink-900' : 'text-ink-400',
                  )}
                >
                  {GRIEVANCE_STATUS_LABELS[step]}
                </span>
              </span>
            </li>
          )
        })}
      </ol>

      <ol className="mt-5 space-y-3 border-t border-ink-900/10 pt-4">
        {[...timeline].reverse().map((entry, index) => (
          <li key={`${entry.status}-${entry.at}-${index}`} className="flex gap-3 text-sm">
            <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-forest-700" aria-hidden="true" />
            <div>
              <p className="font-medium text-ink-900">{GRIEVANCE_STATUS_LABELS[entry.status]}</p>
              <p className="text-xs text-ink-500">
                {formatDateTime(entry.at)} · {entry.by}
              </p>
              <p className="mt-0.5 text-sm text-ink-700">{entry.note}</p>
            </div>
          </li>
        ))}
      </ol>
    </div>
  )
}
