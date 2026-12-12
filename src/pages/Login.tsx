import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { AlertCircle, ArrowRight, Eye, EyeOff, Loader2, Lock, Mail, ShieldCheck } from 'lucide-react'
import { toast } from 'sonner'
import { AuthShell } from '../components/auth/AuthShell'
import { Button } from '../components/ui/button'
import { Input } from '../components/ui/input'
import { Label } from '../components/ui/label'
import { SAMPLE_CREDENTIALS } from '../services/auth.service'
import { landingPathFor, useAuthStore } from '../store/useAuthStore'
import { useAppStore } from '../store/useAppStore'
import { isValidIdentifier } from '../auth/validation'
import { cn } from '../lib/utils'

type FieldErrors = { identifier?: string; password?: string }

export function LoginPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const login = useAuthStore((state) => state.login)
  const status = useAuthStore((state) => state.status)
  const authError = useAuthStore((state) => state.error)
  const clearError = useAuthStore((state) => state.clearError)

  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [errors, setErrors] = useState<FieldErrors>({})

  const submitting = status === 'authenticating'

  const nextPath = () => {
    const requested = (location.state as { from?: string } | null)?.from
    return requested && requested.startsWith('/') ? requested : null
  }

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    const nextErrors: FieldErrors = {}
    if (!identifier.trim()) nextErrors.identifier = 'Enter your email address or mobile number.'
    else if (!isValidIdentifier(identifier)) {
      nextErrors.identifier = 'Enter a valid email address or 10-digit mobile number.'
    }
    if (!password) nextErrors.password = 'Enter your password.'
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return

    try {
      const session = await login({ identifier, password })
      // Load this account's workspace first, then read its profile state.
      useAppStore.getState().applySession(session)
      const profileComplete = useAppStore.getState().citizen.onboardingComplete

      const requested = nextPath()
      const destination = landingPathFor(session, { profileComplete })
      const safeRequested =
        requested &&
        (session.user.role === 'officer'
          ? requested.startsWith('/officer')
          : requested.startsWith('/app') || requested === '/onboarding')

      toast.success(`Welcome back, ${session.user.name.split(' ')[0]}`)
      navigate(safeRequested && requested ? requested : destination, { replace: true })
    } catch {
      // The store exposes the message through `authError`.
      setPassword('')
    }
  }

  const fillSample = (account: (typeof SAMPLE_CREDENTIALS)[number]) => {
    setIdentifier(account.identifier)
    setPassword(account.password)
    setErrors({})
    clearError()
  }

  return (
    <AuthShell
      title="Sign in to Namma Seva"
      subtitle="Use the email address or mobile number registered with your account."
      footer={
        <>
          New to Namma Seva?{' '}
          <Link to="/register" className="font-semibold text-forest-800 hover:underline">
            Create an account
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        {authError ? (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-800"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{authError}</span>
          </div>
        ) : null}

        <div>
          <Label htmlFor="identifier">Email or mobile number</Label>
          <div className="relative mt-1.5">
            <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
            <Input
              id="identifier"
              name="identifier"
              type="text"
              inputMode="email"
              autoComplete="username"
              autoFocus
              placeholder="you@example.com or 98765 43210"
              className="pl-10"
              value={identifier}
              onChange={(event) => {
                setIdentifier(event.target.value)
                clearError()
              }}
              aria-invalid={Boolean(errors.identifier)}
              aria-describedby={errors.identifier ? 'identifier-error' : undefined}
            />
          </div>
          {errors.identifier ? (
            <p id="identifier-error" className="mt-1.5 text-xs font-medium text-red-700">
              {errors.identifier}
            </p>
          ) : null}
        </div>

        <div>
          <div className="flex items-center justify-between gap-2">
            <Label htmlFor="password">Password</Label>
            <button
              type="button"
              onClick={() =>
                toast.info('Password reset will be available once account services are connected.')
              }
              className="text-xs font-medium text-forest-800 hover:underline"
            >
              Forgot password?
            </button>
          </div>
          <div className="relative mt-1.5">
            <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
            <Input
              id="password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              placeholder="Enter your password"
              className="pl-10 pr-11"
              value={password}
              onChange={(event) => {
                setPassword(event.target.value)
                clearError()
              }}
              aria-invalid={Boolean(errors.password)}
              aria-describedby={errors.password ? 'password-error' : undefined}
            />
            <button
              type="button"
              onClick={() => setShowPassword((value) => !value)}
              className="absolute right-1.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-ink-500 transition hover:bg-paper hover:text-ink-800"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          {errors.password ? (
            <p id="password-error" className="mt-1.5 text-xs font-medium text-red-700">
              {errors.password}
            </p>
          ) : null}
        </div>

        <Button type="submit" size="lg" className="w-full" disabled={submitting}>
          {submitting ? (
            <>
              <Loader2 className="animate-spin" /> Signing in…
            </>
          ) : (
            <>
              Sign in <ArrowRight />
            </>
          )}
        </Button>
      </form>

      <div className="mt-6 border-t border-ink-900/10 pt-5">
        <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-400">
          <ShieldCheck className="h-3.5 w-3.5" /> Sample accounts
        </p>
        <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
          {SAMPLE_CREDENTIALS.map((account) => (
            <button
              key={account.identifier}
              type="button"
              onClick={() => fillSample(account)}
              className={cn(
                'rounded-xl border border-ink-900/10 bg-paper/70 px-3 py-2.5 text-left transition',
                'hover:border-forest-300 hover:bg-forest-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emeraldteal-600',
              )}
            >
              <span className="block text-xs font-semibold text-ink-900">{account.label}</span>
              <span className="mt-0.5 block truncate font-mono text-[11px] text-ink-500">
                {account.identifier}
              </span>
              <span className="mt-0.5 block font-mono text-[11px] text-ink-500">{account.password}</span>
            </button>
          ))}
        </div>
        <p className="mt-2 text-[11px] leading-relaxed text-ink-400">
          Select an account to fill the form. Citizen opens the citizen workspace, officer opens the
          municipal console.
        </p>
      </div>
    </AuthShell>
  )
}
