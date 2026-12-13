import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  Fingerprint,
  IndianRupee,
  Loader2,
  Lock,
  Mail,
  Phone,
  UserRound,
  Users,
} from 'lucide-react'
import { toast } from 'sonner'
import { AuthShell } from '../components/auth/AuthShell'
import { Button } from '../components/ui/button'
import { Checkbox } from '../components/ui/checkbox'
import { Input } from '../components/ui/input'
import { Label } from '../components/ui/label'
import { Select } from '../components/ui/select'
import {
  getPasswordStrength,
  validateAadhaar,
  validateAnnualIncome,
  validateEarningMembers,
  validateEmail,
  validateFamilyMembers,
  validateName,
  validatePassword,
  validatePasswordConfirmation,
  validatePhone,
} from '../auth/validation'
import { useAuthStore } from '../store/useAuthStore'
import { useAppStore } from '../store/useAppStore'
import { registerCitizen } from '../services/citizens.service'
import { normalizeIndianMobile } from '../lib/phone'
import { incomeRangeFromAnnual } from '../lib/income'
import { CIRCUMSTANCE_OPTIONS, DISTRICTS_BY_STATE, EMPTY_CITIZEN } from '../mocks/citizen'
import { cn } from '../lib/utils'
import type { AuthSession, IncomeSource } from '../auth/types'
import type { CitizenProfile, Circumstance, Occupation, Role, StateName } from '../types'

const TODAY = new Date().toISOString().slice(0, 10)

const INCOME_SOURCES: { value: IncomeSource; label: string }[] = [
  { value: 'salaried', label: 'Salary or wages' },
  { value: 'daily-wage', label: 'Daily wage work' },
  { value: 'agriculture', label: 'Farming' },
  { value: 'business', label: 'Business or trade' },
  { value: 'pension', label: 'Pension' },
  { value: 'other', label: 'Other' },
]

const STEPS = [
  { title: 'Account details' },
  { title: 'About you' },
  { title: 'Family income' },
  { title: 'Household' },
] as const

/** The main source of income given in registration becomes the profile occupation. */
const OCCUPATION_BY_INCOME_SOURCE: Record<IncomeSource, Occupation | ''> = {
  salaried: 'salaried',
  'daily-wage': 'daily-wage',
  agriculture: 'farmer',
  business: 'self-employed',
  pension: 'retired',
  other: '',
}

const STEP_ONE_FIELDS = [
  'name',
  'email',
  'phone',
  'aadhaarNumber',
  'password',
  'confirmPassword',
  'acceptedTerms',
] as const

const STEP_TWO_FIELDS = ['dateOfBirth', 'gender', 'state', 'district'] as const

const STEP_THREE_FIELDS = [
  'annualFamilyIncome',
  'familyMembers',
  'earningMembers',
  'incomeSource',
] as const

interface FormState {
  name: string
  email: string
  phone: string
  aadhaarNumber: string
  password: string
  confirmPassword: string
  role: Role
  officerCode: string
  dateOfBirth: string
  gender: '' | 'female' | 'male' | 'other'
  state: StateName | ''
  district: string
  address: string
  pincode: string
  annualFamilyIncome: string
  familyMembers: string
  earningMembers: string
  incomeSource: IncomeSource | ''
  circumstances: Circumstance[]
  acceptedTerms: boolean
}

type FieldErrors = Partial<Record<keyof FormState, string>>

/** Whole years for a YYYY-MM-DD date. The server recalculates the same value. */
function ageFromDob(value: string): number | '' {
  if (!value) return ''
  const dob = new Date(`${value}T00:00:00`)
  if (Number.isNaN(dob.getTime())) return ''
  const today = new Date()
  let age = today.getFullYear() - dob.getFullYear()
  const month = today.getMonth() - dob.getMonth()
  if (month < 0 || (month === 0 && today.getDate() < dob.getDate())) age -= 1
  return age >= 1 && age <= 120 ? age : ''
}

export function RegisterPage() {
  const navigate = useNavigate()
  const register = useAuthStore((state) => state.register)
  const status = useAuthStore((state) => state.status)
  const authError = useAuthStore((state) => state.error)
  const language = useAppStore((state) => state.language)
  const completeOnboarding = useAppStore((state) => state.completeOnboarding)

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1)
  const [form, setForm] = useState<FormState>({
    name: '',
    email: '',
    phone: '',
    aadhaarNumber: '',
    password: '',
    confirmPassword: '',
    role: 'citizen',
    officerCode: '',
    dateOfBirth: '',
    gender: '',
    state: '',
    district: '',
    address: '',
    pincode: '',
    annualFamilyIncome: '',
    familyMembers: '',
    earningMembers: '',
    incomeSource: '',
    circumstances: [],
    acceptedTerms: false,
  })
  const [errors, setErrors] = useState<FieldErrors>({})
  const [showPassword, setShowPassword] = useState(false)
  const [touched, setTouched] = useState<Partial<Record<keyof FormState, boolean>>>({})
  // Set after the account exists, so a failed profile save can be retried
  // without trying to create the account a second time.
  const [account, setAccount] = useState<AuthSession | null>(null)
  const [profileError, setProfileError] = useState('')

  const submitting = status === 'authenticating'
  const strength = getPasswordStrength(form.password)
  const districts = form.state ? DISTRICTS_BY_STATE[form.state] ?? [] : []

  const update = (patch: Partial<FormState>) => setForm((current) => ({ ...current, ...patch }))

  const validateField = (field: keyof FormState, value: FormState): string | undefined => {
    switch (field) {
      case 'name':
        return validateName(value.name) ?? undefined
      case 'email':
        return validateEmail(value.email) ?? undefined
      case 'phone':
        return validatePhone(value.phone) ?? undefined
      case 'aadhaarNumber':
        return validateAadhaar(value.aadhaarNumber) ?? undefined
      case 'password':
        return validatePassword(value.password) ?? undefined
      case 'confirmPassword':
        return validatePasswordConfirmation(value.password, value.confirmPassword) ?? undefined
      case 'officerCode':
        return value.role === 'officer' && !value.officerCode.trim()
          ? 'Enter the officer access code from your municipal administrator.'
          : undefined
      case 'dateOfBirth':
        if (!value.dateOfBirth) return 'Enter your date of birth.'
        if (!ageFromDob(value.dateOfBirth)) {
          return 'Check the date of birth. The age must be between 1 and 120.'
        }
        return undefined
      case 'gender':
        return value.gender ? undefined : 'Select an option.'
      case 'state':
        return value.state ? undefined : 'Select your state.'
      case 'district':
        return value.district ? undefined : 'Select your district.'
      case 'pincode':
        if (!value.pincode) return undefined
        return /^[1-9]\d{5}$/.test(value.pincode) ? undefined : 'Enter a valid 6-digit PIN code.'
      case 'annualFamilyIncome':
        return validateAnnualIncome(value.annualFamilyIncome) ?? undefined
      case 'familyMembers':
        return validateFamilyMembers(value.familyMembers) ?? undefined
      case 'earningMembers':
        return validateEarningMembers(value.earningMembers) ?? undefined
      case 'incomeSource':
        return value.incomeSource ? undefined : 'Select the main source of family income.'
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

  const change = (patch: Partial<FormState>) => {
    const next = { ...form, ...patch }
    update(patch)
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

  const validateFields = (fields: readonly (keyof FormState)[]) => {
    const nextErrors: FieldErrors = {}
    for (const field of fields) {
      const message = validateField(field, form)
      if (message) nextErrors[field] = message
    }
    setErrors((current) => {
      const cleared: FieldErrors = { ...current }
      for (const field of fields) cleared[field] = undefined
      return { ...cleared, ...nextErrors }
    })
    setTouched((current) => ({
      ...current,
      ...Object.fromEntries(fields.map((field) => [field, true])),
    }))
    return Object.keys(nextErrors).length === 0
  }

  const nextStep = () => {
    const fields =
      step === 1
        ? STEP_ONE_FIELDS
        : step === 2
          ? STEP_TWO_FIELDS
          : step === 3
            ? STEP_THREE_FIELDS
            : null
    if (fields && !validateFields(fields)) {
      toast.error('Please review the highlighted fields.')
      return
    }
    if (step === 4) {
      void submit()
      return
    }
    setStep((current) => (current + 1) as 2 | 3 | 4)
  }

  const toggleCircumstance = (value: Circumstance) => {
    setForm((current) => ({
      ...current,
      circumstances: current.circumstances.includes(value)
        ? current.circumstances.filter((item) => item !== value)
        : [...current.circumstances, value],
    }))
  }

  /** Builds the citizen profile from the same answers, so nothing is asked twice. */
  const buildProfile = (session: AuthSession): CitizenProfile => ({
    ...EMPTY_CITIZEN,
    id: session.user.citizenId ?? session.user.id,
    name: form.name.trim(),
    email: form.email.trim(),
    phone: normalizeIndianMobile(form.phone) ?? form.phone,
    dateOfBirth: form.dateOfBirth || undefined,
    age: ageFromDob(form.dateOfBirth),
    gender: form.gender,
    state: form.state,
    district: form.district,
    address: form.address.trim() || undefined,
    pincode: form.pincode || undefined,
    language,
    annualIncome: Number(form.annualFamilyIncome),
    aadhaarLast4: form.aadhaarNumber.slice(-4),
    household: {
      ...EMPTY_CITIZEN.household,
      incomeRange: incomeRangeFromAnnual(Number(form.annualFamilyIncome)),
      occupation: form.incomeSource ? OCCUPATION_BY_INCOME_SOURCE[form.incomeSource] : '',
      householdSize: Number(form.familyMembers),
      circumstances: form.circumstances,
    },
    consent: {
      ...EMPTY_CITIZEN.consent,
      dataUseAccepted: true,
      shareWithOfficer: true,
      consentDate: new Date().toISOString(),
    },
  })

  const submit = async () => {
    if (submitting) return
    setProfileError('')
    try {
      // Step 1 creates the account once; a retry reuses it.
      let session = account
      if (!session) {
        session = await register({
          name: form.name,
          email: form.email,
          phone: form.phone,
          password: form.password,
          aadhaarNumber: form.aadhaarNumber,
          annualFamilyIncome: Number(form.annualFamilyIncome),
          familyMembers: Number(form.familyMembers),
          earningMembers: form.earningMembers ? Number(form.earningMembers) : undefined,
          incomeSource: form.incomeSource || 'other',
          role: 'citizen',
          officerCode: undefined,
        })
        useAppStore.getState().applySession(session)
        setAccount(session)
      }

      const saved = await registerCitizen(buildProfile(session))
      completeOnboarding(saved)
      toast.success('Account created', {
        description: 'Your profile is ready and your dashboard is open.',
      })
      navigate('/app/dashboard', { replace: true })
    } catch (error) {
      if (account) {
        // The account exists; only the profile failed. Let the user retry.
        const message =
          error instanceof Error ? error.message : 'Please try again in a moment.'
        setProfileError(message)
        toast.error('Your account was created but your profile did not save', {
          description: message,
        })
      }
      // Otherwise the store shows the sign-up error above the form.
    }
  }

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    nextStep()
  }

  return (
    <AuthShell
      title="Create your account"
      subtitle="One short form. You can change your details later on your profile page."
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
        <div>
          <div className="flex items-center justify-between text-xs font-medium text-ink-500">
            <span>Step {step} of {STEPS.length}</span>
            <span>{STEPS[step - 1].title}</span>
          </div>
          <div className="mt-2 flex gap-1.5" aria-hidden="true">
            {STEPS.map((item, index) => (
              <span
                key={item.title}
                className={cn(
                  'h-1.5 flex-1 rounded-full transition-colors',
                  step > index ? 'bg-forest-700' : 'bg-ink-900/10',
                )}
              />
            ))}
          </div>
        </div>

        {authError && !account ? (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-800"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{authError}</span>
          </div>
        ) : null}

        {profileError ? (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-sm text-amber-900"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              Your account is created. Select “Create account” again to save your profile.
              {' '}
              {profileError}
            </span>
          </div>
        ) : null}

        {step === 1 ? (
          <>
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
                  Used for service updates and your profile. You do not need a code to sign in.
                </p>
              )}
            </div>

            <div>
              <Label htmlFor="aadhaarNumber">Aadhaar ID</Label>
              <div className="relative mt-1.5">
                <Fingerprint className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
                <Input
                  id="aadhaarNumber"
                  name="aadhaarNumber"
                  inputMode="numeric"
                  autoComplete="off"
                  placeholder="12-digit Aadhaar number"
                  className="pl-10"
                  maxLength={12}
                  value={form.aadhaarNumber}
                  onChange={(event) =>
                    change({ aadhaarNumber: event.target.value.replace(/\D/g, '').slice(0, 12) })
                  }
                  onBlur={() => blur('aadhaarNumber')}
                  aria-invalid={Boolean(errors.aadhaarNumber)}
                  aria-describedby={errors.aadhaarNumber ? 'aadhaar-error' : 'aadhaar-hint'}
                />
              </div>
              {errors.aadhaarNumber ? (
                <FieldError id="aadhaar-error" message={errors.aadhaarNumber} />
              ) : (
                <p id="aadhaar-hint" className="mt-1.5 text-xs text-ink-400">
                  Used to link your scheme records. Only the last 4 digits are stored.
                </p>
              )}
            </div>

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
                    {[1, 2, 3, 4].map((item) => (
                      <span
                        key={item}
                        className={cn(
                          'h-full flex-1 rounded-full transition-colors',
                          form.password && strength.score >= item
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
                        acceptedTerms:
                          checked === true
                            ? undefined
                            : 'Accept the terms and privacy notice to continue.',
                      }))
                    }
                  }}
                  className="mt-0.5"
                  aria-invalid={Boolean(errors.acceptedTerms)}
                />
                <span className="text-xs leading-relaxed text-ink-600">
                  I agree to the terms of use and consent to my details being used to personalise
                  scheme and service recommendations.
                </span>
              </label>
              <FieldError id="terms-error" message={errors.acceptedTerms} />
            </div>

            <Button type="button" size="lg" className="w-full" onClick={nextStep}>
              Continue <ArrowRight />
            </Button>
          </>
        ) : null}

        {step === 2 ? (
          <>
            <div>
              <h2 className="text-base font-semibold text-ink-900">About you</h2>
              <p className="mt-0.5 text-xs text-ink-500">
                Your name and mobile number come from the account step. These details help match
                schemes for your district.
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="dateOfBirth">Date of birth</Label>
                <Input
                  id="dateOfBirth"
                  type="date"
                  max={TODAY}
                  className="mt-1.5"
                  value={form.dateOfBirth}
                  onChange={(event) => change({ dateOfBirth: event.target.value })}
                  onBlur={() => blur('dateOfBirth')}
                  aria-invalid={Boolean(errors.dateOfBirth)}
                />
                <FieldError id="dob-error" message={errors.dateOfBirth} />
              </div>
              <div>
                <Label htmlFor="age">Age (calculated)</Label>
                <Input
                  id="age"
                  type="number"
                  className="mt-1.5"
                  value={ageFromDob(form.dateOfBirth)}
                  placeholder="From date of birth"
                  readOnly
                  aria-readonly="true"
                />
                <p className="mt-1 text-xs text-ink-400">Calculated from your date of birth.</p>
              </div>
            </div>

            <div className="sm:max-w-[calc(50%-0.5rem)]">
              <Label htmlFor="gender">Gender</Label>
              <Select
                id="gender"
                className="mt-1.5"
                value={form.gender}
                onChange={(event) =>
                  change({ gender: event.target.value as FormState['gender'] })
                }
                onBlur={() => blur('gender')}
                aria-invalid={Boolean(errors.gender)}
              >
                <option value="">Select</option>
                <option value="female">Female</option>
                <option value="male">Male</option>
                <option value="other">Other</option>
              </Select>
              <FieldError id="gender-error" message={errors.gender} />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="state">State</Label>
                <Select
                  id="state"
                  className="mt-1.5"
                  value={form.state}
                  onChange={(event) =>
                    change({ state: event.target.value as StateName, district: '' })
                  }
                  onBlur={() => blur('state')}
                  aria-invalid={Boolean(errors.state)}
                >
                  <option value="">Select state</option>
                  {Object.keys(DISTRICTS_BY_STATE).map((state) => (
                    <option key={state} value={state}>
                      {state}
                    </option>
                  ))}
                </Select>
                <FieldError id="state-error" message={errors.state} />
              </div>
              <div>
                <Label htmlFor="district">District</Label>
                <Select
                  id="district"
                  className="mt-1.5"
                  value={form.district}
                  onChange={(event) => change({ district: event.target.value })}
                  onBlur={() => blur('district')}
                  disabled={!form.state}
                  aria-invalid={Boolean(errors.district)}
                >
                  <option value="">{form.state ? 'Select district' : 'Select a state first'}</option>
                  {districts.map((district) => (
                    <option key={district} value={district}>
                      {district}
                    </option>
                  ))}
                </Select>
                <FieldError id="district-error" message={errors.district} />
              </div>
            </div>

            <div>
              <Label htmlFor="address">Address</Label>
              <Input
                id="address"
                className="mt-1.5"
                value={form.address}
                placeholder="Door number, street, area"
                maxLength={200}
                onChange={(event) => change({ address: event.target.value })}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="pincode">PIN code</Label>
                <Input
                  id="pincode"
                  inputMode="numeric"
                  maxLength={6}
                  className="mt-1.5"
                  value={form.pincode}
                  placeholder="e.g. 625020"
                  onChange={(event) =>
                    change({ pincode: event.target.value.replace(/\D/g, '').slice(0, 6) })
                  }
                  onBlur={() => blur('pincode')}
                  aria-invalid={Boolean(errors.pincode)}
                />
                <FieldError id="pincode-error" message={errors.pincode} />
              </div>
            </div>

            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center">
              <Button type="button" variant="outline" size="lg" onClick={() => setStep(1)}>
                <ArrowLeft /> Back
              </Button>
              <Button type="button" size="lg" className="flex-1" onClick={nextStep}>
                Continue <ArrowRight />
              </Button>
            </div>
          </>
        ) : null}

        {step === 3 ? (
          <>
            <div>
              <h2 className="text-base font-semibold text-ink-900">Family income</h2>
              <p className="mt-0.5 text-xs text-ink-500">
                These answers help match schemes you may qualify for. You can change them later on
                your profile.
              </p>
            </div>

            <div>
              <Label htmlFor="annualFamilyIncome">Annual family income (₹)</Label>
              <div className="relative mt-1.5">
                <IndianRupee className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
                <Input
                  id="annualFamilyIncome"
                  name="annualFamilyIncome"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  placeholder="e.g. 150000"
                  className="pl-10"
                  value={form.annualFamilyIncome}
                  onChange={(event) => change({ annualFamilyIncome: event.target.value })}
                  onBlur={() => blur('annualFamilyIncome')}
                  aria-invalid={Boolean(errors.annualFamilyIncome)}
                />
              </div>
              <FieldError id="income-error" message={errors.annualFamilyIncome} />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="familyMembers">Family members</Label>
                <div className="relative mt-1.5">
                  <Users className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
                  <Input
                    id="familyMembers"
                    name="familyMembers"
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={30}
                    placeholder="e.g. 4"
                    className="pl-10"
                    value={form.familyMembers}
                    onChange={(event) => change({ familyMembers: event.target.value })}
                    onBlur={() => blur('familyMembers')}
                    aria-invalid={Boolean(errors.familyMembers)}
                  />
                </div>
                <FieldError id="family-members-error" message={errors.familyMembers} />
              </div>
              <div>
                <Label htmlFor="earningMembers">Earning members</Label>
                <Input
                  id="earningMembers"
                  name="earningMembers"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={30}
                  placeholder="Optional"
                  className="mt-1.5"
                  value={form.earningMembers}
                  onChange={(event) => change({ earningMembers: event.target.value })}
                  onBlur={() => blur('earningMembers')}
                  aria-invalid={Boolean(errors.earningMembers)}
                />
                <FieldError id="earning-members-error" message={errors.earningMembers} />
              </div>
            </div>

            <div>
              <Label htmlFor="incomeSource">Main source of family income</Label>
              <Select
                id="incomeSource"
                className="mt-1.5"
                value={form.incomeSource}
                onChange={(event) => change({ incomeSource: event.target.value as IncomeSource })}
                onBlur={() => blur('incomeSource')}
                aria-invalid={Boolean(errors.incomeSource)}
              >
                <option value="">Select a source</option>
                {INCOME_SOURCES.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </Select>
              <FieldError id="income-source-error" message={errors.incomeSource} />
            </div>

            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center">
              <Button type="button" variant="outline" size="lg" onClick={() => setStep(2)}>
                <ArrowLeft /> Back
              </Button>
              <Button type="button" size="lg" className="flex-1" onClick={nextStep}>
                Continue <ArrowRight />
              </Button>
            </div>
          </>
        ) : null}

        {step === 4 ? (
          <>
            <div>
              <h2 className="text-base font-semibold text-ink-900">Household circumstances</h2>
              <p className="mt-0.5 text-xs text-ink-500">
                Select all that apply. These answers help match schemes you may qualify for. The
                step is optional, and you can change it later on your profile.
              </p>
            </div>

            <fieldset>
              <legend className="sr-only">Household circumstances</legend>
              <div className="grid gap-2 sm:grid-cols-2">
                {CIRCUMSTANCE_OPTIONS.map((option) => {
                  const checked = form.circumstances.includes(option.value)
                  return (
                    <label
                      key={option.value}
                      className={cn(
                        'flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border px-3 py-2.5 text-sm transition',
                        checked
                          ? 'border-forest-300 bg-forest-50 text-forest-900'
                          : 'border-ink-900/10 bg-white text-ink-700 hover:border-forest-200',
                      )}
                    >
                      <Checkbox
                        checked={checked}
                        onCheckedChange={() => toggleCircumstance(option.value)}
                      />
                      {option.label}
                    </label>
                  )
                })}
              </div>
            </fieldset>

            <div className="rounded-xl border border-ink-900/10 bg-paper px-3.5 py-3 text-xs leading-relaxed text-ink-500">
              Your occupation is set from the main source of family income you selected
              {form.incomeSource
                ? ` (${INCOME_SOURCES.find((item) => item.value === form.incomeSource)?.label}).`
                : '.'}
            </div>

            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center">
              <Button
                type="button"
                variant="outline"
                size="lg"
                onClick={() => setStep(3)}
                disabled={submitting}
              >
                <ArrowLeft /> Back
              </Button>
              <Button type="submit" size="lg" className="flex-1" disabled={submitting}>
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
            </div>
          </>
        ) : null}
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
