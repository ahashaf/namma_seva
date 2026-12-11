import type { LucideIcon } from 'lucide-react'
import { cn } from '../../lib/utils'

export function StatCard({
  label,
  value,
  icon: Icon,
  tone = 'default',
  hint,
}: {
  label: string
  value: string | number
  icon: LucideIcon
  tone?: 'default' | 'amber' | 'green' | 'red' | 'teal'
  hint?: string
}) {
  const tones = {
    default: 'bg-forest-50 text-forest-700',
    amber: 'bg-amber-50 text-amber-700',
    green: 'bg-green-50 text-green-700',
    red: 'bg-red-50 text-red-700',
    teal: 'bg-emeraldteal-50 text-emeraldteal-700',
  } as const

  return (
    <div className="rounded-2xl border border-ink-900/10 bg-white p-4 shadow-soft">
      <div className="flex items-center justify-between">
        <span className={cn('flex h-9 w-9 items-center justify-center rounded-xl', tones[tone])}>
          <Icon className="h-4 w-4" />
        </span>
      </div>
      <p className="mt-3 text-2xl font-bold tracking-tight text-ink-900">{value}</p>
      <p className="mt-0.5 text-xs font-medium text-ink-500">{label}</p>
      {hint ? <p className="mt-1 text-[11px] text-ink-400">{hint}</p> : null}
    </div>
  )
}
