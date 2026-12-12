import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Accessibility, BadgeCheck, Languages, ShieldCheck } from 'lucide-react'
import { Logo } from '../shared/Logo'

const highlights = [
  {
    icon: BadgeCheck,
    title: 'Everything in one place',
    body: 'Schemes, documents, everyday services and civic complaints share one account and one activity trail.',
  },
  {
    icon: Languages,
    title: 'English and தமிழ்',
    body: 'Switch language at any time. Your preferences follow your profile.',
  },
  {
    icon: Accessibility,
    title: 'Built for everyone',
    body: 'Large touch targets, plain-language copy and readable contrast by default.',
  },
]

/**
 * Shared two-column frame for the authentication screens so login and
 * registration stay visually identical.
 */
export function AuthShell({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string
  subtitle: string
  children: ReactNode
  footer?: ReactNode
}) {
  return (
    <div className="min-h-screen bg-paper lg:grid lg:grid-cols-[1fr_1.05fr]">
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-forest-900 p-10 text-forest-50 lg:flex xl:p-14">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_50%_at_80%_0%,rgba(45,212,191,0.18),transparent),radial-gradient(50%_50%_at_0%_100%,rgba(245,158,11,0.10),transparent)]"
        />
        <div className="relative">
          <Logo to="/" className="[&_span]:text-white" />
          <p className="mt-14 max-w-sm text-3xl font-bold leading-tight text-white">
            Government help, without the runaround.
          </p>
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-forest-100/80">
            One account for benefits, documents, services and civic complaints — in the language you
            think in.
          </p>
          <ul className="mt-10 space-y-5">
            {highlights.map((item) => {
              const Icon = item.icon
              return (
                <li key={item.title} className="flex gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/10 text-emeraldteal-300">
                    <Icon className="h-4.5 w-4.5" />
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-white">{item.title}</p>
                    <p className="mt-0.5 text-sm leading-relaxed text-forest-100/75">{item.body}</p>
                  </div>
                </li>
              )
            })}
          </ul>
        </div>
        <div className="relative flex items-center gap-2 text-xs text-forest-100/70">
          <ShieldCheck className="h-4 w-4 text-emeraldteal-300" />
          <span>Your details are only used to personalise your services.</span>
        </div>
      </aside>

      <main className="flex min-h-screen flex-col px-4 py-8 sm:px-8 lg:justify-center lg:py-12">
        <div className="mx-auto w-full max-w-md">
          <div className="mb-8 flex items-center justify-between lg:hidden">
            <Logo to="/" />
            <Link to="/" className="text-xs font-semibold text-forest-800 hover:underline">
              Back to home
            </Link>
          </div>

          <div className="hidden lg:block">
            <Link to="/" className="text-xs font-medium text-ink-500 transition hover:text-forest-800">
              ← Back to home
            </Link>
          </div>

          <h1 className="mt-4 text-2xl font-bold tracking-tight text-ink-900 sm:text-3xl">{title}</h1>
          <p className="mt-2 text-sm leading-relaxed text-ink-500">{subtitle}</p>

          <div className="mt-7 rounded-2xl border border-ink-900/10 bg-white p-5 shadow-soft sm:p-6">
            {children}
          </div>

          {footer ? <div className="mt-5 text-center text-sm text-ink-600">{footer}</div> : null}

          <p className="mt-8 text-center text-xs leading-relaxed text-ink-400">
            By continuing you agree to the Namma Seva terms of use and privacy notice.
          </p>
        </div>
      </main>
    </div>
  )
}
