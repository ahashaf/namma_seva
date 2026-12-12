import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  Phone,
  ShieldCheck,
  Smartphone,
} from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { AuthShell } from '../components/auth/AuthShell'
import { Button } from '../components/ui/button'
import { Input } from '../components/ui/input'
import { Label } from '../components/ui/label'
import { OTP_SUPPORTED, SAMPLE_CREDENTIALS } from '../services/auth.service'
import { landingPathFor, useAuthStore } from '../store/useAuthStore'
import { useAppStore } from '../store/useAppStore'
import { isValidIdentifier, isValidPhone } from '../auth/validation'
import type { AuthSession, OtpChallenge } from '../auth/types'
import { cn } from '../lib/utils'

type FieldErrors = { identifier?: string; password?: string; otpPhone?: string; otpCode?: string }

export function LoginPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const location = useLocation()
  const login = useAuthStore((state) => state.login)
  const requestOTP = useAuthStore((state) => state.requestOTP)
  const verifyOTP = useAuthStore((state) => state.verifyOTP)
  const status = useAuthStore((state) => state.status)
  const authError = useAuthStore((state) => state.error)
  const clearError = useAuthStore((state) => state.clearError)

  const [mode, setMode] = useState<'password' | 'otp'>('password')
  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [errors, setErrors] = useState<FieldErrors>({})

  const [otpPhone, setOtpPhone] = useState('')
  const [challenge, setChallenge] = useState<OtpChallenge | null>(null)
  const [otpCode, setOtpCode] = useState('')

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

  const sendOtp = async () => {
    const nextErrors: FieldErrors = {}
    if (!otpPhone.trim()) nextErrors.otpPhone = t('auth.otpPhoneError')
    else if (!isValidPhone(otpPhone)) nextErrors.otpPhone = t('auth.otpPhoneInvalid')
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return

    try {
      const created = await requestOTP(otpPhone)
      setChallenge(created)
      setOtpCode('')
      toast.success(t('auth.otpSentTo', { phone: created.phone }))
    } catch {
      // Message is shown in the alert from the store.
    }
  }

  const submitOtp = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!challenge) return

    const nextErrors: FieldErrors = {}
    if (!/^\d{6}$/.test(otpCode.trim())) nextErrors.otpCode = t('auth.otpCodeInvalid')
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return

    try {
      finish(await verifyOTP({ challengeId: challenge.challengeId, code: otpCode.trim() }))
    } catch {
      setOtpCode('')
    }
  }

  const switchMode = (next: 'password' | 'otp') => {
    setMode(next)
    setErrors({})
    clearError()
  }

  const fillSample = (account: (typeof SAMPLE_CREDENTIALS)[number]) => {
    setMode('password')
    setIdentifier(account.identifier)
    setPassword(account.password)
    setErrors({})
    clearError()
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
      {OTP_SUPPORTED ? (
        <div
          role="tablist"
          aria-label={t('auth.signInMethod')}
          className="mb-5 grid grid-cols-2 gap-1 rounded-xl border border-ink-900/10 bg-paper p-1"
        >
          {(
            [
              { value: 'password' as const, label: t('auth.passwordTab'), icon: Lock },
              { value: 'otp' as const, label: t('auth.otpTab'), icon: Smartphone },
            ]
          ).map((option) => {
            const Icon = option.icon
            const active = mode === option.value
            return (
              <button
                key={option.value}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => switchMode(option.value)}
                className={cn(
                  'flex min-h-9 items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-semibold transition',
                  active
                    ? 'bg-white text-forest-900 shadow-soft'
                    : 'text-ink-500 hover:text-ink-800',
                )}
              >
                <Icon className="h-3.5 w-3.5" />
                {option.label}
              </button>
            )
          })}
        </div>
      ) : null}

      {authError ? (
        <div
          role="alert"
          className="mb-5 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-800"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{authError}</span>
        </div>
      ) : null}

      {mode === 'password' ? (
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
              <button
                type="button"
                onClick={() => toast.info(t('auth.passwordResetLater'))}
                className="text-xs font-medium text-forest-800 hover:underline"
              >
                {t('auth.forgot')}
              </button>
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
      ) : (
        <div className="space-y-5">
          {challenge ? (
            <form onSubmit={submitOtp} noValidate className="space-y-4">
              <div className="rounded-xl border border-forest-200 bg-forest-50 px-3.5 py-3 text-sm text-forest-900">
                <p className="flex items-center gap-2 font-medium">
                  <Phone className="h-4 w-4" /> {challenge.phone}
                </p>
                <p className="mt-1 text-xs text-forest-800/80">{t('auth.otpSentTo', { phone: challenge.phone })}</p>
                {challenge.devCode ? (
                  <p className="mt-2 rounded-lg bg-white/70 px-2.5 py-2 font-mono text-xs text-ink-700">
                    {t('auth.otpDevHint', { code: challenge.devCode })}
                  </p>
                ) : null}
              </div>

              <div>
                <Label htmlFor="otp-code">{t('auth.otpCode')}</Label>
                <div className="relative mt-1.5">
                  <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
                  <Input
                    id="otp-code"
                    name="otp-code"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    autoFocus
                    maxLength={6}
                    placeholder="123456"
                    className="pl-10 font-mono tracking-[0.3em]"
                    value={otpCode}
                    onChange={(event) => {
                      setOtpCode(event.target.value.replace(/\D/g, '').slice(0, 6))
                      clearError()
                    }}
                    aria-invalid={Boolean(errors.otpCode)}
                    aria-describedby={errors.otpCode ? 'otp-code-error' : undefined}
                  />
                </div>
                {errors.otpCode ? (
                  <p id="otp-code-error" className="mt-1.5 text-xs font-medium text-red-700">
                    {errors.otpCode}
                  </p>
                ) : null}
              </div>

              <Button type="submit" size="lg" className="w-full" disabled={submitting}>
                {submitting ? (
                  <>
                    <Loader2 className="animate-spin" /> {t('auth.otpVerifying')}
                  </>
                ) : (
                  <>
                    {t('auth.otpVerify')} <ArrowRight />
                  </>
                )}
              </Button>

              <div className="flex items-center justify-between gap-2 text-xs">
                <button
                  type="button"
                  onClick={sendOtp}
                  disabled={submitting}
                  className="font-medium text-forest-800 hover:underline"
                >
                  {t('auth.otpResend')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setChallenge(null)
                    setOtpCode('')
                    setErrors({})
                    clearError()
                  }}
                  className="inline-flex items-center gap-1 font-medium text-ink-500 hover:text-ink-800"
                >
                  <ArrowLeft className="h-3 w-3" /> {t('auth.changeNumber')}
                </button>
              </div>
            </form>
          ) : (
            <form
              onSubmit={(event) => {
                event.preventDefault()
                void sendOtp()
              }}
              noValidate
              className="space-y-4"
            >
              <div>
                <Label htmlFor="otp-phone">{t('auth.otpPhone')}</Label>
                <div className="relative mt-1.5">
                  <Phone className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
                  <Input
                    id="otp-phone"
                    name="otp-phone"
                    type="tel"
                    inputMode="numeric"
                    autoComplete="tel-national"
                    autoFocus
                    placeholder={t('auth.otpPhonePlaceholder')}
                    className="pl-10"
                    value={otpPhone}
                    onChange={(event) => {
                      setOtpPhone(event.target.value)
                      clearError()
                    }}
                    aria-invalid={Boolean(errors.otpPhone)}
                    aria-describedby={errors.otpPhone ? 'otp-phone-error' : 'otp-phone-hint'}
                  />
                </div>
                {errors.otpPhone ? (
                  <p id="otp-phone-error" className="mt-1.5 text-xs font-medium text-red-700">
                    {errors.otpPhone}
                  </p>
                ) : (
                  <p id="otp-phone-hint" className="mt-1.5 text-xs text-ink-400">
                    {t('auth.otpHint')}
                  </p>
                )}
              </div>

              <Button type="submit" size="lg" className="w-full" disabled={submitting}>
                {submitting ? (
                  <>
                    <Loader2 className="animate-spin" /> {t('auth.otpSending')}
                  </>
                ) : (
                  <>
                    {t('auth.otpSend')} <ArrowRight />
                  </>
                )}
              </Button>
            </form>
          )}
        </div>
      )}

      <div className="mt-6 border-t border-ink-900/10 pt-5">
        <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-400">
          <ShieldCheck className="h-3.5 w-3.5" /> {t('auth.sampleAccounts')}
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
        <p className="mt-2 text-[11px] leading-relaxed text-ink-400">{t('auth.sampleHint')}</p>
      </div>
    </AuthShell>
  )
}
