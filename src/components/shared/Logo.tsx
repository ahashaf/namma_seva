import { Link } from 'react-router-dom'
import { cn } from '../../lib/utils'

export function LogoMark({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        'flex h-10 w-10 items-center justify-center rounded-xl bg-forest-700 text-white shadow-sm',
        className,
      )}
      aria-hidden="true"
    >
      <svg viewBox="0 0 32 32" className="h-6 w-6" fill="none">
        <path
          d="M9 24V13.5a7 7 0 0 1 14 0V24"
          stroke="#D1FAE5"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <circle cx="16" cy="12" r="2.3" fill="#F59E0B" />
        <path d="M12 27h8" stroke="#5EEAD4" strokeWidth="2.4" strokeLinecap="round" />
      </svg>
    </span>
  )
}

export function Logo({
  to = '/',
  showTamil = false,
  className,
}: {
  to?: string
  showTamil?: boolean
  className?: string
}) {
  return (
    <Link to={to} className={cn('group flex items-center gap-2.5 rounded-lg', className)}>
      <LogoMark />
      <span className="leading-tight">
        <span className="block text-[17px] font-bold tracking-tight text-forest-800">
          Namma Seva
        </span>
        {showTamil ? (
          <span className="block text-[11px] font-medium text-ink-500 tamil-text">நம்ம சேவை</span>
        ) : (
          <span className="block text-[10px] font-semibold uppercase tracking-[0.16em] text-emeraldteal-700">
            Citizen Platform
          </span>
        )}
      </span>
    </Link>
  )
}
