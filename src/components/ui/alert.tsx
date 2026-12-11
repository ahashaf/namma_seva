import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '../../lib/utils'

const alertVariants = cva('relative flex gap-3 rounded-xl border p-4 text-sm leading-relaxed', {
  variants: {
    variant: {
      info: 'border-emeraldteal-200 bg-emeraldteal-50 text-emeraldteal-900',
      warning: 'border-amber-200 bg-amber-50 text-amber-900',
      success: 'border-green-200 bg-green-50 text-green-900',
      danger: 'border-red-200 bg-red-50 text-red-900',
      neutral: 'border-ink-900/10 bg-paper text-ink-700',
    },
  },
  defaultVariants: { variant: 'info' },
})

const Alert = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement> & VariantProps<typeof alertVariants>
>(({ className, variant, ...props }, ref) => (
  <div ref={ref} role="note" className={cn(alertVariants({ variant }), className)} {...props} />
))
Alert.displayName = 'Alert'

const AlertTitle = React.forwardRef<HTMLHeadingElement, React.HTMLAttributes<HTMLHeadingElement>>(
  ({ className, ...props }, ref) => (
    <h4 ref={ref} className={cn('mb-0.5 text-sm font-semibold', className)} {...props} />
  ),
)
AlertTitle.displayName = 'AlertTitle'

const AlertDescription = React.forwardRef<
  HTMLParagraphElement,
  React.HTMLAttributes<HTMLParagraphElement>
>(({ className, ...props }, ref) => (
  <p ref={ref} className={cn('text-sm opacity-90', className)} {...props} />
))
AlertDescription.displayName = 'AlertDescription'

export { Alert, AlertTitle, AlertDescription }
