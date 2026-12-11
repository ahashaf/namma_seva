import { Loader2 } from 'lucide-react'
import { Skeleton } from '../ui/skeleton'
import { cn } from '../../lib/utils'

export function LoadingBlock({ label = 'Loading demo data' }: { label?: string }) {
  return (
    <div className="flex items-center gap-2 rounded-xl border border-ink-900/10 bg-white px-4 py-6 text-sm text-ink-500">
      <Loader2 className="h-4 w-4 animate-spin text-emeraldteal-700" aria-hidden="true" />
      <span>{label}…</span>
    </div>
  )
}

export function CardGridSkeleton({ count = 3, className }: { count?: number; className?: string }) {
  return (
    <div className={cn('grid gap-4 sm:grid-cols-2 xl:grid-cols-3', className)}>
      {Array.from({ length: count }).map((_, index) => (
        <div key={index} className="surface space-y-3 p-5">
          <div className="flex items-center justify-between">
            <Skeleton className="h-9 w-9 rounded-xl" />
            <Skeleton className="h-5 w-20 rounded-full" />
          </div>
          <Skeleton className="h-4 w-3/4" />
          <Skeleton className="h-3 w-full" />
          <Skeleton className="h-3 w-5/6" />
          <Skeleton className="h-10 w-full rounded-xl" />
        </div>
      ))}
    </div>
  )
}

export function PageSkeleton() {
  return (
    <div className="space-y-5">
      <Skeleton className="h-8 w-64" />
      <Skeleton className="h-4 w-96 max-w-full" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <Skeleton key={index} className="h-28" />
        ))}
      </div>
      <CardGridSkeleton count={3} />
    </div>
  )
}
