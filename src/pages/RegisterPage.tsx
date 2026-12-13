import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  AlertCircle,
  ArrowRight,
  Briefcase,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  Phone,
  ShieldCheck,
  UserRound,
} from 'lucide-react'
import { toast } from 'sonner'
import { AuthShell } from '../components/auth/AuthShell'
import { Button } from '../components/ui/button'
import { Checkbox } from '../components/ui/checkbox'
import { Input } from '../components/ui/input'
import { Label } from '../components/ui/label'
import {
  getPasswordStrength,
  validateEmail,
  validateName,
  validatePassword,
  validatePasswordConfirmation,
  validatePhone,
} from '../auth/validation'
import { authService } from '../services/auth.service'
import { useAuthStore } from '../store/useAuthStore'
import { useAppStore } from '../store/useAppStore'
import { cn } from '../lib/utils'
import type { Role } from '../types'

interface FormState {
  name: string
  email: string
  phone: string
  password: string
  confirmPassword: string
  role: Role
  officerCode: string
  acceptedTerms: boolean
}

type FieldErrors = Partial<Record<keyof FormState, string>>

const roleOptions: { value: Role; title: string; description: string; icon: typeof UserRound }[] = [
  {
    value: 'citizen',
    title: 'Citizen',
    description: 'Access schemes, documents, services and civic complaints.',
    icon: UserRound,
  },
  {
    value: 'officer',
    title: 'Municipal officer',
    description: 'Manage the ward complaint queue and resolution analytics.',
    icon: Briefcase,
  },
]

export function RegisterPage() {
  const navigate = useNavigate()
  const register = useAuthStore((state) => state.register)
  const status = useAuthStore((state) => state.status)
  const authError = useAuthStore((state) => state.error)

  const [form, setForm] = useState<FormState>({
    name: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
    role: 'citizen',
    officerCode: '',
    acceptedTerms: false,
  })
  const [errors, setErrors] = useState<FieldErrors>({})
  const [showPassword, setShowPassword] = useState(false)
  const [touched, setTouched] = useState<Partial<Record<keyof FormState, boolean>>>({})

  // Mobile verification. The account is created only after the code is checked.
  const [otp, setOtp] = useState('')
  const [otpState, setOtpState] = useState<'idle' | 'sending' | 'sent' | 'verifying' | 'verified'>('idle')
  const [challengeId, setChallengeId] = useState('')
  const [devCode, setDevCode] = useState<string | undefined>()
  const [smsDelivered, setSmsDelivered] = useState(false)
  const [phoneVerificationToken, setPhoneVerificationToken] = useState<string | undefined>()
  const [otpError, setOtpError] = useState<string | null>(null)

  const submitting = status === 'authenticating'
  const strength = getPasswordStrength(form.password)

  const update = (patch: Partial<FormState>) => setForm((current) => ({ ...current, ...patch }))

  const validateField = (field: keyof FormState, value: FormState): string | undefined => {
    switch (field) {
      case 'name':
        return validateName(value.name) ?? undefined
      case 'email':
        return validateEmail(value.email) ?? undefined
      case 'phone':
        return validatePhone(value.phone) ?? undefined
      case 'password':
        return validatePassword(value.password) ?? undefined
      case 'confirmPassword':
        return validatePasswordConfirmation(value.password, value.confirmPassword) ?? undefined
      case 'officerCode':
        return value.role === 'officer' && !value.officerCode.trim()
          ? 'Enter the officer access code from your municipal administrator.'
          : undefined
      case 'acceptedTerms':
        return value.acceptedTerms ? undefined : 'Accept the terms and privacy notice to continue.'
      default:
        return undefined
    }
  }

  const blur = (field: keyof FormState) => {
    setTouched((current) => ({ ...current, [field]: true }))
    setErrors((current) => ({ ...current, [field]: validateField(field, form) }))
  }

  const resetVerification = () => {
    setOtp('')
    setOtpState('idle')
    setChallengeId('')
    setDevCode(undefined)
    setSmsDelivered(false)
    setPhoneVerificationToken(undefined)
    setOtpError(null)
  }

  const sendCode = async () => {
    const phoneError = validatePhone(form.phone)
    if (phoneError) {
      setErrors((current) => ({ ...current, phone: phoneError }))
      return
    }
    setOtpState('sending')
    setOtpError(null)
    try {
      const challenge = await authService.requestPhoneVerification(form.phone)
      setChallengeId(challenge.challengeId)
      setDevCode(challenge.devCode)
      setSmsDelivered(Boolean(challenge.smsDelivered))
      setOtpState('sent')
      toast.success(challenge.smsDelivered ? 'Code sent' : 'Code created', {
        description: challenge.smsDelivered
          ? `Sent to ${challenge.phone}. It expires in 5 minutes.`
          : `No SMS gateway is configured. ${challenge.devCode ? `Development code: ${challenge.devCode}` : 'Use the code from the server log.'}`,
      })
    } catch (error) {
      setOtpState('idle')
      setOtpError(error instanceof Error ? error.message : 'The code could not be created.')
    }
  }

  const verifyCode = async () => {
    if (!/^\d{6}$/.test(otp)) {
      setOtpError('Enter the 6-digit code.')
      return
    }
    setOtpState('verifying')
    setOtpError(null)
    try {
      const result = await authService.verifyPhoneVerification({ challengeId, code: otp })
      setPhoneVerificationToken(result.phoneVerificationToken)
      setOtpState('verified')
      toast.success('Mobile number verified')
    } catch (error) {
      setOtpState('sent')
      setOtpError(error instanceof Error ? error.message : 'The code is not correct.')
    }
  }

  const change = (patch: Partial<FormState>) => {
    const next = { ...form, ...patch }
    update(patch)
    if (patch.phone !== undefined && patch.phone !== form.phone) resetVerification()
    // Re-validate fields the user has already blurred so messages stay current.
    const nextErrors: FieldErrors = { ...errors }
    for (const key of Object.keys(patch) as (keyof FormState)[]) {
      if (touched[key] || (key === 'confirmPassword' && touched.password)) {
        nextErrors[key] = validateField(key, next)
      }
    }
    if (patch.password !== undefined && touched.confirmPassword) {
      nextErrors.confirmPassword =
        validatePasswordConfirmation(next.password, next.confirmPassword) ?? undefined
    }
    setErrors(nextErrors)
  }

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    const fields: (keyof FormState)[] = [
      'name',
      'email',
      'phone',
      'password',
      'confirmPassword',
      'officerCode',
      'acceptedTerms',
    ]
    const nextErrors: FieldErrors = {}
    for (const field of fields) {
      const message = validateField(field, form)
      if (message) nextErrors[field] = message
    }
    if (!phoneVerificationToken) {
      nextErrors.phone = 'Verify your mobile number with the code before creating the account.'
    }
    setErrors(nextErrors)
    setTouched(Object.fromEntries(fields.map((field) => [field, true])))

    if (Object.keys(nextErrors).length > 0) {
      toast.error('Please review the highlighted fields.')
      return
    }

    try {
      const session = await register({
        name: form.name,
        email: form.email,
        phone: form.phone,
        password: form.password,
        role: form.role,
        officerCode: form.role === 'officer' ? form.officerCode.trim() : undefined,
        phoneVerificationToken,
      })
      useAppStore.getState().applySession(session)
      toast.success('Account created', {
        description:
          session.user.role === 'officer'
            ? 'Your officer console is ready.'
            : 'Complete your profile to see personalised schemes.',
      })
      navigate(session.user.role === 'officer' ? '/officer' : '/onboarding', { replace: true })
    } catch {
      // The store surfaces the message in the alert below.
    }
  }

  return (
    <AuthShell
      title="Create your account"
      subtitle="It takes about a minute. You can complete your profile after signing in."
      footer={
        <>
          Already registered?{' '}
          <Link to="/login" className="font-semibold text-forest-800 hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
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
          <Label htmlFor="name">Full name</Label>
          <div className="relative mt-1.5">
            <UserRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
            <Input
              id="name"
              name="name"
              autoComplete="name"
              placeholder="As printed on your documents"
              className="pl-10"
              value={form.name}
              onChange={(event) => change({ name: event.target.value })}
              onBlur={() => blur('name')}
              aria-invalid={Boolean(errors.name)}
              aria-describedby={errors.name ? 'name-error' : undefined}
            />
          </div>
          <FieldError id="name-error" message={errors.name} />
        </div>

        <div>
          <Label htmlFor="email">Email address</Label>
          <div className="relative mt-1.5">
            <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
            <Input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              className="pl-10"
              value={form.email}
              onChange={(event) => change({ email: event.target.value })}
              onBlur={() => blur('email')}
              aria-invalid={Boolean(errors.email)}
              aria-describedby={errors.email ? 'email-error' : undefined}
            />
          </div>
          <FieldError id="email-error" message={errors.email} />
        </div>

        <div>
          <Label htmlFor="phone">Mobile number</Label>
          <div className="relative mt-1.5">
            <Phone className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
            <Input
              id="phone"
              name="phone"
              type="tel"
              inputMode="numeric"
              autoComplete="tel-national"
              placeholder="10-digit mobile number"
              className="pl-10"
              value={form.phone}
              onChange={(event) => change({ phone: event.target.value })}
              onBlur={() => blur('phone')}
              aria-invalid={Boolean(errors.phone)}
              aria-describedby={errors.phone ? 'phone-error' : 'phone-hint'}
            />
          </div>
          {errors.phone ? (
            <FieldError id="phone-error" message={errors.phone} />
          ) : (
            <p id="phone-hint" className="mt-1.5 text-xs text-ink-400">
              Used for service updates. A one-time password will be sent to this number.
            </p>
          )}

          <div className="mt-2.5 rounded-xl border border-ink-900/10 bg-paper p-3">
            {otpState === 'verified' ? (
              <p className="flex items-center gap-1.5 text-xs font-medium text-green-800">
                <CheckCircle2 className="h-4 w-4" /> Mobile number verified
              </p>
            ) : (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => void sendCode()}
                    disabled={otpState === 'sending' || otpState === 'verifying'}
                  >
                    {otpState === 'sending' ? <Loader2 className="animate-spin" /> : <ShieldCheck />}
                    {otpState === 'sending' ? 'Sending…' : otpState === 'sent' ? 'Resend code' : 'Send verification code'}
                  </Button>
                  <span className="text-[11px] text-ink-500">
                    {otpState === 'sent'
                      ? smsDelivered
                        ? 'Code sent by SMS. It expires in 5 minutes.'
                        : devCode
                          ? `No SMS gateway is configured. Development code: ${devCode}`
                          : 'No SMS gateway is configured. Use the code from the server log.'
                      : 'Verify this number to create the account.'}
                  </span>
                </div>

                {otpState === 'sent' || otpState === 'verifying' ? (
                  <div className="mt-2.5 flex flex-wrap items-end gap-2">
                    <div className="flex-1">
                      <Label htmlFor="otp" className="text-xs">
                        Enter the 6-digit code
                      </Label>
                      <Input
                        id="otp"
                        inputMode="numeric"
                        maxLength={6}
                        value={otp}
                        onChange={(event) => setOtp(event.target.value.replace(/\D/g, '').slice(0, 6))}
                        className="mt-1 max-w-40 tracking-[0.3em]"
                        autoComplete="one-time-code"
                      />
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => void verifyCode()}
                      disabled={otpState === 'verifying'}
                    >
                      {otpState === 'verifying' ? <Loader2 className="animate-spin" /> : <Check />}
                      Verify
                    </Button>
                  </div>
                ) : null}

                {otpError ? (
                  <p role="alert" className="mt-2 text-xs font-medium text-red-700">
                    {otpError}
                  </p>
                ) : null}
              </>
            )}
          </div>
        </div>

        <fieldset>
          <legend className="text-sm font-medium leading-none text-ink-900">I am registering as</legend>
          <div className="mt-2 grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label="Account role">
            {roleOptions.map((option) => {
              const Icon = option.icon
              const selected = form.role === option.value
              return (
                <label
                  key={option.value}
                  className={cn(
                    'cursor-pointer rounded-xl border p-3 transition',
                    selected
                      ? 'border-forest-700 bg-forest-50 ring-1 ring-forest-700'
                      : 'border-ink-900/10 bg-white hover:border-forest-200',
                  )}
                >
                  <input
                    type="radio"
                    name="role"
                    value={option.value}
                    checked={selected}
                    onChange={() => {
                      update({ role: option.value })
                      if (option.value !== 'officer') setErrors((current) => ({ ...current, officerCode: undefined }))
                    }}
                    className="sr-only"
                  />
                  <span className="flex items-center gap-2">
                    <Icon className={cn('h-4 w-4', selected ? 'text-forest-800' : 'text-ink-400')} />
                    <span className="text-sm font-semibold text-ink-900">{option.title}</span>
                    {selected ? <Check className="ml-auto h-4 w-4 text-forest-700" /> : null}
                  </span>
                  <span className="mt-1 block text-xs leading-relaxed text-ink-500">
                    {option.description}
                  </span>
                </label>
              )
            })}
          </div>
        </fieldset>

        {form.role === 'officer' ? (
          <div>
            <Label htmlFor="officerCode">Officer access code</Label>
            <div className="relative mt-1.5">
              <ShieldCheck className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
              <Input
                id="officerCode"
                name="officerCode"
                type="text"
                autoComplete="off"
                placeholder="Provided by your municipal administrator"
                className="pl-10"
                value={form.officerCode}
                onChange={(event) => change({ officerCode: event.target.value })}
                onBlur={() => blur('officerCode')}
                aria-invalid={Boolean(errors.officerCode)}
                aria-describedby={errors.officerCode ? 'officer-code-error' : 'officer-code-hint'}
              />
            </div>
            {errors.officerCode ? (
              <FieldError id="officer-code-error" message={errors.officerCode} />
            ) : (
              <p id="officer-code-hint" className="mt-1.5 text-xs text-ink-400">
                Officer accounts are created by the municipal administrator. Ask your supervisor for
                the access code. The officer console shows every ward complaint, so this step is
                checked.
              </p>
            )}
          </div>
        ) : null}

        <div>
          <Label htmlFor="password">Password</Label>
          <div className="relative mt-1.5">
            <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
            <Input
              id="password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              placeholder="At least 8 characters"
              className="pl-10 pr-11"
              value={form.password}
              onChange={(event) => change({ password: event.target.value })}
              onBlur={() => blur('password')}
              aria-invalid={Boolean(errors.password)}
              aria-describedby="password-strength"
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

          <div id="password-strength" className="mt-2" aria-live="polite">
            <div className="flex items-center gap-2">
              <div className="flex h-1.5 flex-1 gap-1" aria-hidden="true">
                {[1, 2, 3, 4].map((step) => (
                  <span
                    key={step}
                    className={cn(
                      'h-full flex-1 rounded-full transition-colors',
                      form.password && strength.score >= step
                        ? ['bg-red-500', 'bg-amber-500', 'bg-emeraldteal-500', 'bg-emeraldteal-700'][
                            strength.score - 1
                          ]
                        : 'bg-ink-900/10',
                    )}
                  />
                ))}
              </div>
              <span className="w-16 text-right text-[11px] font-medium text-ink-500">
                {form.password ? strength.label : ''}
              </span>
            </div>
            <p className="mt-1.5 text-xs text-ink-400">
              {form.password && strength.unmet.length > 0
                ? `Add ${strength.unmet.join(', ')}.`
                : 'Use 8+ characters with letters, numbers and a symbol.'}
            </p>
          </div>
          <FieldError id="password-error" message={errors.password} />
        </div>

        <div>
          <Label htmlFor="confirmPassword">Confirm password</Label>
          <div className="relative mt-1.5">
            <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
            <Input
              id="confirmPassword"
              name="confirmPassword"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              placeholder="Re-enter your password"
              className="pl-10"
              value={form.confirmPassword}
              onChange={(event) => change({ confirmPassword: event.target.value })}
              onBlur={() => blur('confirmPassword')}
              aria-invalid={Boolean(errors.confirmPassword)}
              aria-describedby={errors.confirmPassword ? 'confirm-password-error' : undefined}
            />
          </div>
          <FieldError id="confirm-password-error" message={errors.confirmPassword} />
        </div>

        <div>
          <label className="flex cursor-pointer items-start gap-2.5">
            <Checkbox
              checked={form.acceptedTerms}
              onCheckedChange={(checked) => {
                change({ acceptedTerms: checked === true })
                if (touched.acceptedTerms) {
                  setErrors((current) => ({
                    ...current,
                    acceptedTerms: checked === true ? undefined : 'Accept the terms and privacy notice to continue.',
                  }))
                }
              }}
              className="mt-0.5"
              aria-invalid={Boolean(errors.acceptedTerms)}
            />
            <span className="text-xs leading-relaxed text-ink-600">
              I agree to the terms of use and consent to my details being used to personalise scheme
              and service recommendations.
            </span>
          </label>
          <FieldError id="terms-error" message={errors.acceptedTerms} />
        </div>

        <Button type="submit" size="lg" className="w-full" disabled={submitting}>
          {submitting ? (
            <>
              <Loader2 className="animate-spin" /> Creating account…
            </>
          ) : (
            <>
              Create account <ArrowRight />
            </>
          )}
        </Button>
      </form>
    </AuthShell>
  )
}

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null
  return (
    <p id={id} className="mt-1.5 text-xs font-medium text-red-700">
      {message}
    </p>
  )
}
