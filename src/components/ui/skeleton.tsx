import { cn } from '../../lib/utils'

function Skeleton({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn('animate-pulse rounded-xl bg-ink-900/[0.07]', className)}
      aria-hidden="true"
      {...props}
    />
  )
}

export { Skeleton }
