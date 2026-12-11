import * as React from 'react'
import { ChevronDown } from 'lucide-react'
import { cn } from '../../lib/utils'

/**
 * Accessible native select. Native controls keep large touch targets and work
 * well for low-digital-literacy users and mobile browsers.
 */
const Select = React.forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement>>(
  ({ className, children, ...props }, ref) => (
    <div className="relative">
      <select
        ref={ref}
        className={cn(
          'h-11 w-full appearance-none rounded-xl border border-ink-900/15 bg-white px-3.5 pr-10 text-sm text-ink-900 shadow-sm outline-none transition focus:border-emeraldteal-600 focus:ring-2 focus:ring-emeraldteal-600/20 disabled:cursor-not-allowed disabled:bg-paper disabled:text-ink-400',
          className,
        )}
        {...props}
      >
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-500" />
    </div>
  ),
)
Select.displayName = 'Select'

export { Select }
