import { AlertTriangle, RotateCw } from 'lucide-react'
import { Button } from '../ui/button'

export function ErrorState({
  title = 'Something went wrong',
  description = 'The demo service could not load this data. Please try again.',
  onRetry,
}: {
  title?: string
  description?: string
  onRetry?: () => void
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-red-200 bg-red-50/60 px-6 py-10 text-center">
      <AlertTriangle className="mb-3 h-6 w-6 text-red-700" aria-hidden="true" />
      <h3 className="text-sm font-semibold text-red-900">{title}</h3>
      <p className="mt-1 max-w-sm text-sm text-red-800/90">{description}</p>
      {onRetry ? (
        <Button variant="outline" size="sm" className="mt-4" onClick={onRetry}>
          <RotateCw /> Try again
        </Button>
      ) : null}
    </div>
  )
}
