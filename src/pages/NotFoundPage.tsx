import { Link } from 'react-router-dom'
import { Compass, Home } from 'lucide-react'
import { Button } from '../components/ui/button'
import { Logo } from '../components/shared/Logo'

export function NotFoundPage() {
  return (
    <div className="flex min-h-screen flex-col bg-paper">
      <header className="container-page flex h-16 items-center">
        <Logo />
      </header>
      <main className="container-page flex flex-1 flex-col items-center justify-center py-12 text-center">
        <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-forest-50 text-forest-700">
          <Compass className="h-7 w-7" />
        </span>
        <p className="eyebrow mt-5">404</p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight text-ink-900">This page does not exist</h1>
        <p className="mt-2 max-w-md text-sm leading-relaxed text-ink-500">
          The link may be old, or the page may not be part of the Namma Seva prototype. Return to the
          landing page or open the citizen dashboard.
        </p>
        <div className="mt-6 flex flex-col gap-2 sm:flex-row">
          <Button asChild>
            <Link to="/">
              <Home /> Back to home
            </Link>
          </Button>
          <Button asChild variant="outline">
            <Link to="/app/dashboard">Citizen dashboard</Link>
          </Button>
        </div>
      </main>
    </div>
  )
}
