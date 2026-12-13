import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  FileCheck2,
  Languages,
  ShieldCheck,
  UserRound,
} from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Button } from '../components/ui/button'
import { Input } from '../components/ui/input'
import { Label } from '../components/ui/label'
import { Select } from '../components/ui/select'
import { Checkbox } from '../components/ui/checkbox'
import { Switch } from '../components/ui/switch'
import { Progress } from '../components/ui/progress'
import { Logo } from '../components/shared/Logo'
import { useAppStore } from '../store/useAppStore'
import { registerCitizen } from '../services/citizens.service'
import { ApiError } from '../lib/http'
import { IS_LIVE_API } from '../lib/api-config'
import { normalizeIndianMobile, PHONE_ERROR } from '../lib/phone'
import { EMPTY_CITIZEN, CIRCUMSTANCE_OPTIONS, DISTRICTS_BY_STATE, INCOME_OPTIONS, OCCUPATION_OPTIONS } from '../mocks/citizen'
import { HUB_DOCUMENTS } from '../mocks/documents'
import { cn } from '../lib/utils'
import type { CitizenProfile, Circumstance, DocumentType, IncomeRange, Language, Occupation, StateName } from '../types'

const TODAY = new Date().toISOString().slice(0, 10)

const STEPS = [
  { key: 'language', title: 'Language', icon: Languages },
  { key: 'profile', title: 'About you', icon: UserRound },
  { key: 'household', title: 'Household', icon: CheckCircle2 },
  { key: 'documents', title: 'Documents', icon: FileCheck2 },
  { key: 'consent', title: 'Consent', icon: ShieldCheck },
] as const

type FormState = CitizenProfile

export function OnboardingPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const completeOnboarding = useAppStore((state) => state.completeOnboarding)
  const existing = useAppStore((state) => state.citizen)
  const language = useAppStore((state) => state.language)

  const [step, setStep] = useState(0)
  const [saving, setSaving] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [form, setForm] = useState<FormState>({
    ...EMPTY_CITIZEN,
    id: existing.id,
    name: existing.name,
    email: existing.email,
    phone: existing.phone,
    phoneVerified: existing.phoneVerified,
    dateOfBirth: existing.dateOfBirth,
    language,
  })

  /** Whole years for a YYYY-MM-DD date. The server recalculates the same value. */
  const ageFromDob = (value: string) => {
    if (!value) return ''
    const dob = new Date(`${value}T00:00:00`)
    if (Number.isNaN(dob.getTime())) return ''
    const today = new Date()
    let age = today.getFullYear() - dob.getFullYear()
    const month = today.getMonth() - dob.getMonth()
    if (month < 0 || (month === 0 && today.getDate() < dob.getDate())) age -= 1
    return age >= 1 && age <= 120 ? age : ''
  }

  const districts = useMemo(
    () => (form.state ? DISTRICTS_BY_STATE[form.state] ?? [] : []),
    [form.state],
  )

  const update = (patch: Partial<FormState>) => setForm((current) => ({ ...current, ...patch }))

  const validateStep = (): boolean => {
    const next: Record<string, string> = {}
    if (step === 1) {
      if (!form.name.trim() || form.name.trim().length < 2) next.name = 'Enter a name with at least 2 characters.'
      else if (!/^[a-zA-Z\u0B80-\u0BFF\s.'-]+$/.test(form.name.trim())) {
        next.name = 'Use letters, spaces, hyphens or apostrophes only.'
      }
      if (!form.dateOfBirth) next.dateOfBirth = 'Enter your date of birth.'
      else if (!form.age) next.dateOfBirth = 'Check the date of birth. The age must be between 1 and 120.'
      if (!form.gender) next.gender = 'Select an option.'
      if (!normalizeIndianMobile(form.phone)) next.phone = PHONE_ERROR
      if (!form.state) next.state = 'Select your state.'
      if (!form.district) next.district = 'Select your district.'
    }
    if (step === 4 && !form.consent.dataUseAccepted) {
      next.consent = 'Accept the privacy notice to finish.'
    }
    setErrors(next)
    return Object.keys(next).length === 0
  }

  const next = () => {
    if (!validateStep()) return
    if (step < STEPS.length - 1) {
      setStep((value) => value + 1)
      return
    }
    void finish()
  }

  /** Saves the profile (to MongoDB in live mode) and only continues on success. */
  const finish = async () => {
    if (saving) return
    setSaving(true)
    try {
      const saved = await registerCitizen({
        ...form,
        phone: normalizeIndianMobile(form.phone) ?? form.phone,
      })
      completeOnboarding(saved)
      toast.success('Profile saved', {
        description: IS_LIVE_API
          ? 'Your details are saved to your account.'
          : 'Your personalised dashboard is ready.',
      })
      navigate('/app/dashboard', { replace: true })
    } catch (error) {
      if (error instanceof ApiError && Object.keys(error.fieldErrors).length > 0) {
        const fieldErrors: Record<string, string> = {}
        for (const [field, message] of Object.entries(error.fieldErrors)) {
          fieldErrors[field.startsWith('consent') ? 'consent' : field] = message
        }
        setErrors(fieldErrors)
        const profileFields = ['name', 'phone', 'age', 'gender', 'state', 'district']
        if (profileFields.some((field) => field in fieldErrors)) setStep(1)
      }
      toast.error('Could not save your profile', {
        description: error instanceof Error ? error.message : 'Please try again.',
      })
    } finally {
      setSaving(false)
    }
  }

  const skip = () => {
    // Optional steps can be skipped; identity and consent stay required.
    if (step === 2 || step === 3) {
      setStep((value) => value + 1)
      setErrors({})
      return
    }
    next()
  }

  const toggleDocument = (type: DocumentType) => {
    update({
      documents: form.documents.includes(type)
        ? form.documents.filter((item) => item !== type)
        : [...form.documents, type],
    })
  }

  const toggleCircumstance = (value: Circumstance) => {
    update({
      household: {
        ...form.household,
        circumstances: form.household.circumstances.includes(value)
          ? form.household.circumstances.filter((item) => item !== value)
          : [...form.household.circumstances, value],
      },
    })
  }

  return (
    <div className="min-h-screen bg-paper lg:grid lg:grid-cols-[0.85fr_1.15fr]">
      <aside className="hidden flex-col justify-between bg-forest-900 p-10 text-forest-50 lg:flex">
        <div>
          <Logo to="/" className="[&_span]:text-white" />
          <p className="mt-12 max-w-sm text-3xl font-bold leading-tight text-white">
            A profile that works for you, not against you.
          </p>
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-forest-100/80">
            Six short questions help the assistant find relevant benefits and show the right next
            steps. You can skip anything optional.
          </p>
          <ul className="mt-8 space-y-3 text-sm">
            {[
              'No Aadhaar number, document file or biometric data',
              'Every answer stays in this browser',
              'Change or clear your answers at any time',
            ].map((item) => (
              <li key={item} className="flex items-start gap-2.5">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-emeraldteal-300" />
                <span className="text-forest-100/90">{item}</span>
              </li>
            ))}
          </ul>
        </div>
        
      </aside>

      <main className="mx-auto w-full max-w-2xl px-4 py-8 sm:px-8 lg:py-12">
        <div className="mb-6 flex items-center justify-between lg:hidden">
          <Logo to="/app/dashboard" />
        </div>

        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="eyebrow">{t('onboarding.stepOf', { current: step + 1, total: STEPS.length })}</p>
            <h1 className="mt-1 text-2xl font-bold text-ink-900">{t('onboarding.title')}</h1>
          </div>
          <Button asChild variant="ghost" size="sm" className="hidden sm:inline-flex">
            <Link to="/">Exit</Link>
          </Button>
        </div>
        <p className="mt-1 text-sm leading-relaxed text-ink-500">{t('onboarding.subtitle')}</p>
        <Progress value={((step + 1) / STEPS.length) * 100} className="mt-4" />

        <ol className="mt-5 flex items-center gap-1.5 overflow-x-auto hide-scrollbar" aria-label="Onboarding steps">
          {STEPS.map((item, index) => {
            const Icon = item.icon
            const done = index < step
            return (
              <li key={item.key} className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => (index < step ? setStep(index) : undefined)}
                  disabled={index > step}
                  aria-current={index === step ? 'step' : undefined}
                  className={cn(
                    'flex min-h-9 items-center gap-1.5 whitespace-nowrap rounded-full border px-3 text-xs font-semibold transition',
                    index === step
                      ? 'border-forest-700 bg-forest-700 text-white'
                      : done
                        ? 'border-forest-200 bg-forest-50 text-forest-800'
                        : 'border-ink-900/10 bg-white text-ink-400',
                  )}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {item.title}
                </button>
              </li>
            )
          })}
        </ol>

        <div className="mt-5 rounded-2xl border border-ink-900/10 bg-white p-5 shadow-soft sm:p-6">
          {step === 0 ? (
            <section aria-labelledby="language-title">
              <h2 id="language-title" className="text-lg font-semibold">
                {t('onboarding.languageTitle')}
              </h2>
              <p className="mt-1 text-sm text-ink-500">{t('onboarding.languageSubtitle')}</p>
              <div className="mt-5 grid gap-3 sm:grid-cols-2">
                {([
                  { value: 'en', title: 'English', sample: 'What documents do I need?' },
                  { value: 'ta', title: 'தமிழ்', sample: 'என்ன ஆவணங்கள் தேவை?' },
                  { value: 'tanglish', title: 'Tanglish', sample: 'Enna aavanangal thevai?' },
                ] as { value: Language; title: string; sample: string }[]).map((item) => (
                  <button
                    key={item.value}
                    type="button"
                    onClick={() => update({ language: item.value })}
                    aria-pressed={form.language === item.value}
                    className={cn(
                      'rounded-2xl border-2 p-4 text-left transition',
                      form.language === item.value
                        ? 'border-forest-700 bg-forest-50'
                        : 'border-ink-900/10 bg-white hover:border-forest-300',
                    )}
                  >
                    <span className="flex items-center justify-between">
                      <span className="text-base font-semibold text-ink-900">{item.title}</span>
                      <span
                        className={cn(
                          'flex h-5 w-5 items-center justify-center rounded-full border',
                          form.language === item.value
                            ? 'border-forest-700 bg-forest-700 text-white'
                            : 'border-ink-900/20',
                        )}
                      >
                        {form.language === item.value ? <Check className="h-3 w-3" strokeWidth={3} /> : null}
                      </span>
                    </span>
                    <span className={cn('mt-2 block text-sm text-ink-500', item.value === 'ta' && 'tamil-text')}>
                      “{item.sample}”
                    </span>
                  </button>
                ))}
              </div>
              <p className="mt-5 rounded-xl border border-ink-900/10 bg-paper px-3.5 py-3 text-xs leading-relaxed text-ink-500">
                You can change your language at any time from the header.
              </p>
            </section>
          ) : null}

          {step === 1 ? (
            <section aria-labelledby="profile-title" className="space-y-4">
              <div>
                <h2 id="profile-title" className="text-lg font-semibold">
                  {t('onboarding.profileTitle')}
                </h2>
                <p className="mt-1 text-sm text-ink-500">{t('onboarding.profileSubtitle')}</p>
              </div>
              <div>
                <Label htmlFor="name">Full name</Label>
                <Input
                  id="name"
                  className="mt-1.5"
                  value={form.name}
                  placeholder="e.g. Kavitha Raman"
                  onChange={(event) => update({ name: event.target.value })}
                  aria-invalid={Boolean(errors.name)}
                  aria-describedby={errors.name ? 'name-error' : undefined}
                />
                {errors.name ? (
                  <p id="name-error" className="mt-1 text-xs text-red-700">
                    {errors.name}
                  </p>
                ) : null}
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <Label htmlFor="dateOfBirth">Date of birth</Label>
                  <Input
                    id="dateOfBirth"
                    type="date"
                    max={TODAY}
                    className="mt-1.5"
                    value={form.dateOfBirth ?? ''}
                    onChange={(event) => {
                      const value = event.target.value
                      update({ dateOfBirth: value, age: ageFromDob(value) })
                    }}
                    aria-invalid={Boolean(errors.dateOfBirth)}
                  />
                  {errors.dateOfBirth ? (
                    <p className="mt-1 text-xs text-red-700">{errors.dateOfBirth}</p>
                  ) : null}
                </div>
                <div>
                  <Label htmlFor="age">Age (calculated)</Label>
                  <Input
                    id="age"
                    type="number"
                    className="mt-1.5"
                    value={form.age}
                    placeholder="From date of birth"
                    readOnly
                    aria-readonly="true"
                  />
                  <p className="mt-1 text-xs text-ink-400">Calculated automatically from your date of birth.</p>
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <Label htmlFor="gender">Gender</Label>
                  <Select
                    id="gender"
                    className="mt-1.5"
                    value={form.gender}
                    onChange={(event) => update({ gender: event.target.value as CitizenProfile['gender'] })}
                    aria-invalid={Boolean(errors.gender)}
                  >
                    <option value="">Select</option>
                    <option value="female">Female</option>
                    <option value="male">Male</option>
                    <option value="other">Other</option>
                  </Select>
                  {errors.gender ? <p className="mt-1 text-xs text-red-700">{errors.gender}</p> : null}
                </div>
              </div>
              <div>
                <Label htmlFor="phone">Mobile number</Label>
                <Input
                  id="phone"
                  type="tel"
                  className="mt-1.5"
                  value={form.phone ?? ''}
                  readOnly
                  aria-describedby="phone-hint"
                  aria-invalid={Boolean(errors.phone)}
                />
                <p id="phone-hint" className="mt-1 flex items-center gap-1.5 text-xs text-ink-400">
                  {form.phoneVerified ? (
                    <>
                      <CheckCircle2 className="h-3.5 w-3.5 text-green-700" /> Verified mobile number on
                      your account.
                    </>
                  ) : (
                    'From your account. Verify it from your profile to add the verified badge.'
                  )}
                </p>
                {errors.phone ? <p className="mt-1 text-xs text-red-700">{errors.phone}</p> : null}
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <Label htmlFor="state">State</Label>
                  <Select
                    id="state"
                    className="mt-1.5"
                    value={form.state}
                    onChange={(event) =>
                      update({ state: event.target.value as StateName, district: '' })
                    }
                    aria-invalid={Boolean(errors.state)}
                  >
                    <option value="">Select state</option>
                    {Object.keys(DISTRICTS_BY_STATE).map((state) => (
                      <option key={state} value={state}>
                        {state}
                      </option>
                    ))}
                  </Select>
                  {errors.state ? <p className="mt-1 text-xs text-red-700">{errors.state}</p> : null}
                </div>
                <div>
                  <Label htmlFor="district">District</Label>
                  <Select
                    id="district"
                    className="mt-1.5"
                    value={form.district}
                    onChange={(event) => update({ district: event.target.value })}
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
                  {errors.district ? <p className="mt-1 text-xs text-red-700">{errors.district}</p> : null}
                </div>
              </div>

              <div>
                <Label htmlFor="address">Address</Label>
                <Input
                  id="address"
                  className="mt-1.5"
                  value={form.address ?? ''}
                  placeholder="Door number, street, area"
                  onChange={(event) => update({ address: event.target.value })}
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
                    value={form.pincode ?? ''}
                    placeholder="e.g. 625020"
                    onChange={(event) => update({ pincode: event.target.value.replace(/\D/g, '').slice(0, 6) })}
                    aria-invalid={Boolean(errors.pincode)}
                  />
                  {errors.pincode ? <p className="mt-1 text-xs text-red-700">{errors.pincode}</p> : null}
                </div>
                <div>
                  <Label htmlFor="annualIncome">Annual family income (₹)</Label>
                  <Input
                    id="annualIncome"
                    type="number"
                    inputMode="numeric"
                    min={0}
                    className="mt-1.5"
                    value={form.annualIncome ?? ''}
                    placeholder="e.g. 150000"
                    onChange={(event) =>
                      update({ annualIncome: event.target.value === '' ? undefined : Number(event.target.value) })
                    }
                    aria-invalid={Boolean(errors.annualIncome)}
                  />
                  {errors.annualIncome ? (
                    <p className="mt-1 text-xs text-red-700">{errors.annualIncome}</p>
                  ) : null}
                </div>
              </div>
            </section>
          ) : null}

          {step === 2 ? (
            <section aria-labelledby="household-title" className="space-y-5">
              <div>
                <h2 id="household-title" className="text-lg font-semibold">
                  {t('onboarding.householdTitle')}
                  <span className="ml-2 text-xs font-medium text-ink-400">Optional</span>
                </h2>
                <p className="mt-1 text-sm text-ink-500">{t('onboarding.householdSubtitle')}</p>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <Label htmlFor="income">Annual household income</Label>
                  <Select
                    id="income"
                    className="mt-1.5"
                    value={form.household.incomeRange}
                    onChange={(event) =>
                      update({
                        household: { ...form.household, incomeRange: event.target.value as IncomeRange },
                      })
                    }
                  >
                    <option value="">Prefer not to say</option>
                    {INCOME_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </Select>
                </div>
                <div>
                  <Label htmlFor="occupation">Occupation</Label>
                  <Select
                    id="occupation"
                    className="mt-1.5"
                    value={form.household.occupation}
                    onChange={(event) =>
                      update({
                        household: { ...form.household, occupation: event.target.value as Occupation },
                      })
                    }
                  >
                    <option value="">Prefer not to say</option>
                    {OCCUPATION_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </Select>
                </div>
              </div>
              <div>
                <Label htmlFor="household-size">Household size</Label>
                <Input
                  id="household-size"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={30}
                  className="mt-1.5 sm:max-w-[160px]"
                  value={form.household.householdSize || ''}
                  placeholder="e.g. 4"
                  onChange={(event) =>
                    update({
                      household: {
                        ...form.household,
                        householdSize: Number(event.target.value) || 0,
                      },
                    })
                  }
                />
              </div>
              <fieldset>
                <legend className="text-sm font-medium text-ink-700">
                  Relevant household circumstances
                </legend>
                <p className="mt-0.5 text-xs text-ink-500">Select all that apply. These affect recommendations.</p>
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  {CIRCUMSTANCE_OPTIONS.map((option) => {
                    const checked = form.household.circumstances.includes(option.value)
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
            </section>
          ) : null}

          {step === 3 ? (
            <section aria-labelledby="documents-title">
              <h2 id="documents-title" className="text-lg font-semibold">
                {t('onboarding.documentsTitle')}
                <span className="ml-2 text-xs font-medium text-ink-400">Optional</span>
              </h2>
              <p className="mt-1 text-sm text-ink-500">{t('onboarding.documentsSubtitle')}</p>
              <div className="mt-4 grid gap-2 sm:grid-cols-2">
                {HUB_DOCUMENTS.map((doc) => {
                  const checked = form.documents.includes(doc.type)
                  return (
                    <label
                      key={doc.type}
                      className={cn(
                        'flex min-h-12 cursor-pointer items-start gap-3 rounded-xl border p-3 text-sm transition',
                        checked
                          ? 'border-forest-300 bg-forest-50'
                          : 'border-ink-900/10 bg-white hover:border-forest-200',
                      )}
                    >
                      <Checkbox
                        checked={checked}
                        onCheckedChange={() => toggleDocument(doc.type)}
                        className="mt-0.5"
                      />
                      <span>
                        <span className="block font-medium text-ink-900">{doc.label}</span>
                        <span className="mt-0.5 block text-xs text-ink-500">{doc.description}</span>
                      </span>
                    </label>
                  )
                })}
              </div>
              <div className="mt-4 rounded-xl border border-ink-900/10 bg-paper p-4">
                <p className="text-xs font-semibold text-ink-900">Services in your account</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {['Ration and fair price shop', 'LPG refill booking', 'Civic issue reporting', 'Grievance tracking'].map(
                    (service) => (
                      <span
                        key={service}
                        className="rounded-full border border-forest-200 bg-white px-2.5 py-1 text-[11px] font-medium text-forest-800"
                      >
                        {service}
                      </span>
                    ),
                  )}
                </div>
                <p className="mt-2 text-[11px] leading-relaxed text-ink-500">
                  Ration, LPG and complaint records appear here as you use each service. No document
                  number or file is requested.
                </p>
              </div>
            </section>
          ) : null}

          {step === 4 ? (
            <section aria-labelledby="consent-title" className="space-y-5">
              <div>
                <h2 id="consent-title" className="text-lg font-semibold">
                  {t('onboarding.consentTitle')}
                </h2>
                <p className="mt-1 text-sm text-ink-500">{t('onboarding.consentSubtitle')}</p>
              </div>
              <label
                className={cn(
                  'flex cursor-pointer items-start gap-3 rounded-xl border p-4',
                  errors.consent ? 'border-red-300 bg-red-50/50' : 'border-ink-900/10 bg-paper',
                )}
              >
                <Checkbox
                  checked={form.consent.dataUseAccepted}
                  onCheckedChange={(checked) =>
                    update({ consent: { ...form.consent, dataUseAccepted: checked === true } })
                  }
                  className="mt-0.5"
                />
                <span className="text-sm leading-relaxed text-ink-700">
                  I consent to Namma Seva using these details to personalise scheme, document and
                  service recommendations. Results are preliminary guidance, not an official
                  eligibility decision.
                  <span className="mt-1 block text-xs text-ink-500">
                    Required to finish setting up your profile.
                  </span>
                </span>
              </label>
              {errors.consent ? <p className="text-xs text-red-700">{errors.consent}</p> : null}

              <div className="space-y-3 rounded-xl border border-ink-900/10 bg-white p-4">
                <SettingRow
                  title="Share my complaint with the officer console"
                  description="Lets the municipal officer view status updates for this browser session."
                  checked={form.consent.shareWithOfficer}
                  onChange={(checked) =>
                    update({ consent: { ...form.consent, shareWithOfficer: checked } })
                  }
                />
                <SettingRow
                  title="Help improve this platform"
                  description="Anonymous interaction counts only. Off by default."
                  checked={form.consent.analyticsOptIn}
                  onChange={(checked) => update({ consent: { ...form.consent, analyticsOptIn: checked } })}
                />
                <SettingRow
                  title="Read assistant replies aloud"
                  description="Uses your browser's built-in speech option."
                  checked={form.accessibility.voiceReadAloud}
                  onChange={(checked) =>
                    update({ accessibility: { ...form.accessibility, voiceReadAloud: checked } })
                  }
                />
              </div>
            </section>
          ) : null}

          <div className="mt-6 flex flex-col-reverse gap-2 border-t border-ink-900/10 pt-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2">
              <Button
                variant="ghost"
                onClick={() => (step === 0 ? navigate('/') : setStep((value) => value - 1))}
              >
                <ArrowLeft /> {t('common.back')}
              </Button>
              {step === 2 || step === 3 ? (
                <Button variant="ghost" onClick={skip}>
                  {t('common.skip')}
                </Button>
              ) : null}
            </div>
            <Button onClick={next} size="lg" className="sm:min-w-[190px]" disabled={saving}>
              {saving ? 'Saving…' : step === STEPS.length - 1 ? t('onboarding.finish') : t('common.next')}
              {step === STEPS.length - 1 ? <CheckCircle2 /> : <ArrowRight />}
            </Button>
          </div>
        </div>

      </main>
    </div>
  )
}

function SettingRow({
  title,
  description,
  checked,
  onChange,
}: {
  title: string
  description: string
  checked: boolean
  onChange: (checked: boolean) => void
}) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div>
        <p className="text-sm font-medium text-ink-900">{title}</p>
        <p className="mt-0.5 text-xs leading-relaxed text-ink-500">{description}</p>
      </div>
      <Switch checked={checked} onCheckedChange={onChange} aria-label={title} />
    </div>
  )
}
