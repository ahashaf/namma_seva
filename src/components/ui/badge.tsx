import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '../../lib/utils'

const badgeVariants = cva(
  'inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-semibold leading-none whitespace-nowrap',
  {
    variants: {
      variant: {
        default: 'border-forest-200 bg-forest-50 text-forest-800',
        teal: 'border-emeraldteal-200 bg-emeraldteal-50 text-emeraldteal-800',
        amber: 'border-amber-200 bg-amber-50 text-amber-800',
        success: 'border-green-200 bg-green-50 text-green-800',
        warning: 'border-amber-300 bg-amber-100 text-amber-900',
        danger: 'border-red-200 bg-red-50 text-red-800',
        muted: 'border-ink-900/10 bg-paper text-ink-500',
        outline: 'border-ink-900/15 bg-white text-ink-700',
        dark: 'border-forest-700 bg-forest-700 text-white',
      },
    },
    defaultVariants: { variant: 'default' },
  },
)

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />
}

export { Badge, badgeVariants }
