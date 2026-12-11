import * as React from 'react'
import { Slot } from '@radix-ui/react-slot'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '../../lib/utils'

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-semibold transition-colors disabled:pointer-events-none disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emeraldteal-600 [&_svg]:size-4 [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        default: 'bg-forest-700 text-white hover:bg-forest-800 shadow-sm',
        secondary: 'bg-forest-50 text-forest-800 hover:bg-forest-100 border border-forest-200',
        outline: 'border border-ink-900/15 bg-white text-ink-900 hover:bg-paper',
        ghost: 'text-ink-700 hover:bg-ink-900/5 hover:text-ink-900',
        amber: 'bg-amber-600 text-white hover:bg-amber-700 shadow-sm',
        destructive: 'bg-red-700 text-white hover:bg-red-800',
        link: 'text-emeraldteal-700 underline-offset-4 hover:underline p-0 h-auto',
        soft: 'bg-emeraldteal-50 text-emeraldteal-800 hover:bg-emeraldteal-100 border border-emeraldteal-200',
      },
      size: {
        default: 'h-11 px-5',
        sm: 'h-9 rounded-lg px-3 text-xs',
        lg: 'h-13 min-h-12 px-7 text-base',
        icon: 'h-11 w-11',
        'icon-sm': 'h-9 w-9 rounded-lg',
      },
    },
    defaultVariants: { variant: 'default', size: 'default' },
  },
)

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : 'button'
    return <Comp className={cn(buttonVariants({ variant, size, className }))} ref={ref} {...props} />
  },
)
Button.displayName = 'Button'

export { Button, buttonVariants }
