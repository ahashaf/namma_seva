import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { AlertCircle, ArrowRight, Eye, EyeOff, Loader2, Lock, Mail } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { AuthShell } from '../components/auth/AuthShell'
import { Button } from '../components/ui/button'
import { Input } from '../components/ui/input'
import { Label } from '../components/ui/label'
import { landingPathFor, useAuthStore } from '../store/useAuthStore'
import { useAppStore } from '../store/useAppStore'
import { isValidIdentifier } from '../auth/validation'
import type { AuthSession } from '../auth/types'

type FieldErrors = { identifier?: string; password?: string }

export function LoginPage() {
  const { t } = useTranslation()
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

  /** Loads the matching workspace and navigates to the right home screen. */
  const finish = (session: AuthSession) => {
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
      finish(await login({ identifier, password }))
    } catch {
      // The store exposes the message through `authError`.
      setPassword('')
    }
  }

  return (
    <AuthShell
      title={t('auth.signInTitle')}
      subtitle={t('auth.signInSubtitle')}
      footer={
        <>
          {t('auth.newHere')}{' '}
          <Link to="/register" className="font-semibold text-forest-800 hover:underline">
            {t('auth.createAccount')}
          </Link>
        </>
      }
    >
      {authError ? (
        <div
          role="alert"
          className="mb-5 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-800"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{authError}</span>
        </div>
      ) : null}

      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        <div>
          <Label htmlFor="identifier">{t('auth.identifier')}</Label>
          <div className="relative mt-1.5">
            <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
            <Input
              id="identifier"
              name="identifier"
              type="text"
              inputMode="email"
              autoComplete="username"
              autoFocus
              placeholder={t('auth.identifierPlaceholder')}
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
            <Label htmlFor="password">{t('auth.password')}</Label>
            <Link to="/forgot-password" className="text-xs font-medium text-forest-800 hover:underline">{t('auth.forgot')}</Link>
          </div>
          <div className="relative mt-1.5">
            <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
            <Input
              id="password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              placeholder={t('auth.passwordPlaceholder')}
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
              aria-label={showPassword ? t('auth.hidePassword') : t('auth.showPassword')}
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
              <Loader2 className="animate-spin" /> {t('auth.signingIn')}
            </>
          ) : (
            <>
              {t('auth.signIn')} <ArrowRight />
            </>
          )}
        </Button>
      </form>
    </AuthShell>
  )
}
