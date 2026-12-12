import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { Menu, X } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Logo } from '../shared/Logo'
import { Button } from '../ui/button'
import { LanguageToggle } from '../shared/LanguageToggle'

const links = [
  { label: 'Features', to: '/#features' },
  { label: 'How it works', to: '/#how-it-works' },
  { label: 'Languages', to: '/#languages' },
  { label: 'Privacy', to: '/#privacy' },
]

export function PublicLayout() {
  const [open, setOpen] = useState(false)
  const location = useLocation()
  const navigate = useNavigate()

  const go = (to: string) => {
    setOpen(false)
    if (!to.startsWith('/#')) {
      navigate(to)
      return
    }
    const sectionId = to.slice(2)
    if (location.pathname !== '/') {
      navigate('/')
      window.setTimeout(() => document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' }), 150)
      return
    }
    document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' })
  }

  return (
    <div className="flex min-h-screen flex-col bg-paper">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-forest-700 focus:px-4 focus:py-2 focus:text-white"
      >
        Skip to content
      </a>
      <header className="sticky top-0 z-40 border-b border-ink-900/10 bg-paper/90 backdrop-blur">
        <div className="container-page flex h-16 items-center justify-between gap-4">
          <Logo />
          <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
            {links.map((link) => (
              <button
                key={link.label}
                type="button"
                onClick={() => go(link.to)}
                className="rounded-lg px-3 py-2 text-sm font-medium text-ink-700 transition hover:bg-forest-50 hover:text-forest-800"
              >
                {link.label}
              </button>
            ))}
          </nav>
          <div className="flex items-center gap-2">
            <div className="hidden sm:block">
              <LanguageToggle compact />
            </div>
            <Button asChild size="sm" variant="outline" className="hidden sm:inline-flex">
              <Link to="/login">Sign in</Link>
            </Button>
            <Button asChild size="sm" className="hidden sm:inline-flex">
              <Link to="/register">Create account</Link>
            </Button>
            <button
              type="button"
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-ink-900/10 bg-white text-ink-700 md:hidden"
              aria-expanded={open}
              aria-controls="mobile-menu"
              aria-label={open ? 'Close menu' : 'Open menu'}
              onClick={() => setOpen((value) => !value)}
            >
              {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>
        {open ? (
          <div id="mobile-menu" className="border-t border-ink-900/10 bg-white px-4 py-4 md:hidden">
            <nav aria-label="Mobile" className="flex flex-col gap-1">
              {links.map((link) => (
                <button
                  key={link.label}
                  type="button"
                  onClick={() => go(link.to)}
                  className="rounded-lg px-3 py-3 text-left text-sm font-medium text-ink-700 hover:bg-paper"
                >
                  {link.label}
                </button>
              ))}
            </nav>
            <div className="mt-3 flex items-center gap-2">
              <LanguageToggle compact />
              <Button asChild variant="outline" className="flex-1">
                <Link to="/login">Sign in</Link>
              </Button>
              <Button asChild className="flex-1">
                <Link to="/register">Create account</Link>
              </Button>
            </div>
          </div>
        ) : null}
      </header>

      <main id="main" className="flex-1">
        <Outlet />
      </main>

      <footer className="mt-16 border-t border-ink-900/10 bg-white">
        <div className="container-page grid gap-10 py-12 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <Logo />
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-ink-500">
              One platform for benefits, documents, everyday services and civic complaints — built
              around the citizen, not the department.
            </p>
          </div>
          <FooterColumn title="Account">
            <FooterLink to="/login">Citizen sign in</FooterLink>
            <FooterLink to="/register">Create an account</FooterLink>
            <FooterLink to="/login">Officer sign in</FooterLink>
          </FooterColumn>
          <FooterColumn title="Product">
            <FooterLink to="/#features">Features</FooterLink>
            <FooterLink to="/#how-it-works">How it works</FooterLink>
            <FooterLink to="/#languages">Languages</FooterLink>
            <FooterLink to="/#privacy">Privacy</FooterLink>
          </FooterColumn>
          <FooterColumn title="About Namma Seva">
            <p className="text-sm leading-relaxed text-ink-500">
              Namma Seva brings benefits, documents, everyday services and civic complaints into one
              citizen account.
            </p>
            <p className="mt-3 text-sm text-ink-500">
              Your details are used only to personalise the services you use.
            </p>
          </FooterColumn>
        </div>
        <div className="border-t border-ink-900/10">
          <div className="container-page flex flex-col gap-2 py-5 text-xs text-ink-500 sm:flex-row sm:items-center sm:justify-between">
            <p>© 2026 Namma Seva. Citizen Services Platform.</p>
            <p>English · தமிழ்</p>
          </div>
        </div>
      </footer>
    </div>
  )
}

function FooterColumn({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <h3 className="mb-3 text-sm font-semibold text-ink-900">{title}</h3>
      <div className="space-y-2.5">{children}</div>
    </div>
  )
}

function FooterLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link to={to} className="block text-sm text-ink-500 transition hover:text-forest-800">
      {children}
    </Link>
  )
}
