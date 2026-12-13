import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import {
  Accessibility,
  Check,
  Globe,
  LogOut,
  NotebookPen,
  ShieldCheck,
  UserRound,
} from 'lucide-react'
import { PageHeader } from '../components/shared/PageHeader'
import { Button } from '../components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card'
import { Input } from '../components/ui/input'
import { Label } from '../components/ui/label'
import { Select } from '../components/ui/select'
import { Switch } from '../components/ui/switch'
import { Separator } from '../components/ui/separator'
import { Badge } from '../components/ui/badge'
import { useAppStore } from '../store/useAppStore'
import { useAuthStore } from '../store/useAuthStore'
import { useLogout } from '../auth/useLogout'
import { ApiError } from '../lib/http'
import {
  CIRCUMSTANCE_OPTIONS,
  DISTRICTS_BY_STATE,
  INCOME_OPTIONS,
  OCCUPATION_OPTIONS,
} from '../mocks/citizen'
import type {
  AccessibilitySettings,
  Circumstance,
  CitizenProfile,
  NotificationPreferences,
  StateName,
} from '../types'

const TODAY = new Date().toISOString().slice(0, 10)

export function ProfilePage() {
  const navigate = useNavigate()
  const citizen = useAppStore((state) => state.citizen)
  const language = useAppStore((state) => state.language)
  const documents = useAppStore((state) => state.documents)
  const saveCitizenProfile = useAppStore((state) => state.saveCitizenProfile)
  const setLanguage = useAppStore((state) => state.setLanguage)
  const session = useAuthStore((state) => state.session)
  const logout = useLogout()

  const [draft, setDraft] = useState<CitizenProfile>({
    ...citizen,
    household: { ...citizen.household, circumstances: [...citizen.household.circumstances] },
    consent: { ...citizen.consent },
    accessibility: { ...citizen.accessibility },
    notificationPrefs: { ...citizen.notificationPrefs },
  })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)

  const districts = draft.state ? DISTRICTS_BY_STATE[draft.state] ?? [] : []

  const save = async () => {
    if (saving) return
    const next: Record<string, string> = {}
    if (!draft.name.trim() || draft.name.trim().length < 2) next.name = 'Enter a name with at least 2 characters.'
    if (!draft.age || Number(draft.age) < 1 || Number(draft.age) > 120) next.age = 'Enter an age between 1 and 120.'
    if (!draft.state) next.state = 'Select a state.'
    if (!draft.district) next.district = 'Select a district.'
    setErrors(next)
    if (Object.keys(next).length) {
      toast.error('Some profile details need attention')
      return
    }

    setSaving(true)
    try {
      await saveCitizenProfile(draft)
      setLanguage(draft.language)
      toast.success('Profile saved', { description: 'Your details and preferences are updated.' })
    } catch (error) {
      if (error instanceof ApiError && Object.keys(error.fieldErrors).length > 0) {
        setErrors(error.fieldErrors)
      }
      toast.error('Could not save your profile', {
        description: error instanceof Error ? error.message : 'Please try again.',
      })
    } finally {
      setSaving(false)
    }
  }

  const toggleCircumstance = (value: Circumstance) => {
    setDraft({
      ...draft,
      household: {
        ...draft.household,
        circumstances: draft.household.circumstances.includes(value)
          ? draft.household.circumstances.filter((item) => item !== value)
          : [...draft.household.circumstances, value],
      },
    })
  }

  const setAccessibility = (key: keyof AccessibilitySettings, value: boolean) => {
    setDraft({ ...draft, accessibility: { ...draft.accessibility, [key]: value } })
  }

  const setNotificationPref = (key: keyof NotificationPreferences, value: boolean) => {
    setDraft({ ...draft, notificationPrefs: { ...draft.notificationPrefs, [key]: value } })
  }

  const activeDocuments = documents.filter((doc) => doc.status === 'verified' || doc.status === 'available')

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Profile and settings"
        title="Your profile"
        description="Manage your household details, language, notifications, accessibility and consent preferences."
        actions={
          <>
            <Button size="sm" onClick={() => void save()} disabled={saving}>
              <Check /> Save changes
            </Button>
          </>
        }
      />

      <div className="grid gap-5 lg:grid-cols-[1.5fr_0.9fr]">
        <div className="space-y-5">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <UserRound className="h-4 w-4 text-forest-700" /> Basic details
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <Label htmlFor="profile-name">Full name</Label>
                  <Input
                    id="profile-name"
                    className="mt-1.5"
                    value={draft.name}
                    onChange={(event) => setDraft({ ...draft, name: event.target.value })}
                    aria-invalid={Boolean(errors.name)}
                  />
                  {errors.name ? <p className="mt-1 text-xs text-red-700">{errors.name}</p> : null}
                </div>
                <div>
                  <Label htmlFor="profile-age">Age</Label>
                  <Input
                    id="profile-age"
                    type="number"
                    min={1}
                    max={120}
                    className="mt-1.5"
                    value={draft.age}
                    onChange={(event) =>
                      setDraft({ ...draft, age: event.target.value === '' ? '' : Number(event.target.value) })
                    }
                    aria-invalid={Boolean(errors.age)}
                  />
                  {errors.age ? <p className="mt-1 text-xs text-red-700">{errors.age}</p> : null}
                </div>
                <div>
                  <Label htmlFor="profile-dob">Date of birth</Label>
                  <Input
                    id="profile-dob"
                    type="date"
                    max={TODAY}
                    className="mt-1.5"
                    value={draft.dateOfBirth ?? ''}
                    onChange={(event) => {
                      const value = event.target.value
                      const dob = new Date(`${value}T00:00:00`)
                      let age: number | '' = ''
                      if (value && !Number.isNaN(dob.getTime())) {
                        const today = new Date()
                        let years = today.getFullYear() - dob.getFullYear()
                        const month = today.getMonth() - dob.getMonth()
                        if (month < 0 || (month === 0 && today.getDate() < dob.getDate())) years -= 1
                        age = years >= 1 && years <= 120 ? years : ''
                      }
                      setDraft({ ...draft, dateOfBirth: value || undefined, age })
                    }}
                    aria-invalid={Boolean(errors.dateOfBirth)}
                  />
                  {errors.dateOfBirth ? (
                    <p className="mt-1 text-xs text-red-700">{errors.dateOfBirth}</p>
                  ) : null}
                </div>
                <div>
                  <Label htmlFor="profile-address">Address</Label>
                  <Input
                    id="profile-address"
                    className="mt-1.5"
                    value={draft.address ?? ''}
                    placeholder="Door number, street, area"
                    onChange={(event) => setDraft({ ...draft, address: event.target.value })}
                  />
                </div>
                <div>
                  <Label htmlFor="profile-pincode">PIN code</Label>
                  <Input
                    id="profile-pincode"
                    inputMode="numeric"
                    maxLength={6}
                    className="mt-1.5"
                    value={draft.pincode ?? ''}
                    onChange={(event) =>
                      setDraft({ ...draft, pincode: event.target.value.replace(/\D/g, '').slice(0, 6) })
                    }
                    aria-invalid={Boolean(errors.pincode)}
                  />
                  {errors.pincode ? <p className="mt-1 text-xs text-red-700">{errors.pincode}</p> : null}
                </div>
                <div>
                  <Label htmlFor="profile-income">Annual family income (₹)</Label>
                  <Input
                    id="profile-income"
                    type="number"
                    inputMode="numeric"
                    min={0}
                    className="mt-1.5"
                    value={draft.annualIncome ?? ''}
                    onChange={(event) =>
                      setDraft({
                        ...draft,
                        annualIncome: event.target.value === '' ? undefined : Number(event.target.value),
                      })
                    }
                  />
                </div>
                <div>
                  <Label htmlFor="profile-aadhaar">Aadhaar — last 4 digits</Label>
                  <Input
                    id="profile-aadhaar"
                    inputMode="numeric"
                    maxLength={4}
                    className="mt-1.5"
                    value={draft.aadhaarLast4 ?? ''}
                    placeholder="e.g. 4821"
                    onChange={(event) =>
                      setDraft({ ...draft, aadhaarLast4: event.target.value.replace(/\D/g, '').slice(0, 4) })
                    }
                    aria-invalid={Boolean(errors.aadhaarLast4)}
                  />
                  <p className="mt-1 text-[11px] text-ink-400">
                    Never enter the full number. Only this mask is stored.
                  </p>
                </div>
                <div className="sm:col-span-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-paper px-3 py-2.5">
                    <span className="text-xs text-ink-600">Mobile number</span>
                    <span className="flex items-center gap-2 text-sm font-medium text-ink-900">
                      {draft.phone ?? '—'}
                      {draft.phoneVerified ? (
                        <Badge variant="success">Verified</Badge>
                      ) : (
                        <Badge variant="warning">Not verified</Badge>
                      )}
                    </span>
                  </div>
                </div>
                <div>
                  <Label htmlFor="profile-state">State</Label>
                  <Select
                    id="profile-state"
                    className="mt-1.5"
                    value={draft.state}
                    onChange={(event) =>
                      setDraft({ ...draft, state: event.target.value as StateName, district: '' })
                    }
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
                  <Label htmlFor="profile-district">District</Label>
                  <Select
                    id="profile-district"
                    className="mt-1.5"
                    value={draft.district}
                    onChange={(event) => setDraft({ ...draft, district: event.target.value })}
                    disabled={!draft.state}
                  >
                    <option value="">Select district</option>
                    {districts.map((district) => (
                      <option key={district} value={district}>
                        {district}
                      </option>
                    ))}
                  </Select>
                  {errors.district ? <p className="mt-1 text-xs text-red-700">{errors.district}</p> : null}
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <NotebookPen className="h-4 w-4 text-forest-700" /> Household information
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <Label htmlFor="profile-income">Annual income</Label>
                  <Select
                    id="profile-income"
                    className="mt-1.5"
                    value={draft.household.incomeRange}
                    onChange={(event) =>
                      setDraft({
                        ...draft,
                        household: { ...draft.household, incomeRange: event.target.value as CitizenProfile['household']['incomeRange'] },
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
                  <Label htmlFor="profile-occupation">Occupation</Label>
                  <Select
                    id="profile-occupation"
                    className="mt-1.5"
                    value={draft.household.occupation}
                    onChange={(event) =>
                      setDraft({
                        ...draft,
                        household: { ...draft.household, occupation: event.target.value as CitizenProfile['household']['occupation'] },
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
                <div>
                  <Label htmlFor="profile-size">Household size</Label>
                  <Input
                    id="profile-size"
                    type="number"
                    min={1}
                    max={30}
                    className="mt-1.5"
                    value={draft.household.householdSize || ''}
                    onChange={(event) =>
                      setDraft({
                        ...draft,
                        household: { ...draft.household, householdSize: Number(event.target.value) || 0 },
                      })
                    }
                  />
                </div>
              </div>
              <fieldset>
                <legend className="text-sm font-medium text-ink-700">Circumstances</legend>
                <div className="mt-2 flex flex-wrap gap-2">
                  {CIRCUMSTANCE_OPTIONS.map((option) => {
                    const checked = draft.household.circumstances.includes(option.value)
                    return (
                      <button
                        key={option.value}
                        type="button"
                        onClick={() => toggleCircumstance(option.value)}
                        aria-pressed={checked}
                        className={
                          checked
                            ? 'min-h-9 rounded-full border border-forest-300 bg-forest-50 px-3 text-xs font-medium text-forest-900'
                            : 'min-h-9 rounded-full border border-ink-900/15 bg-white px-3 text-xs font-medium text-ink-600 hover:bg-paper'
                        }
                      >
                        {option.label}
                      </button>
                    )
                  })}
                </div>
              </fieldset>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Accessibility className="h-4 w-4 text-forest-700" /> Accessibility
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <SettingRow
                title="Larger text"
                description="Increases the base text size across the workspace."
                checked={draft.accessibility.largeText}
                onChange={(value) => setAccessibility('largeText', value)}
              />
              <Separator />
              <SettingRow
                title="Higher contrast"
                description="Strengthens text and border contrast."
                checked={draft.accessibility.highContrast}
                onChange={(value) => setAccessibility('highContrast', value)}
              />
              <Separator />
              <SettingRow
                title="Reduce motion"
                description="Turns off non-essential animation and smooth scrolling."
                checked={draft.accessibility.reduceMotion}
                onChange={(value) => setAccessibility('reduceMotion', value)}
              />
              <Separator />
              <SettingRow
                title="Read assistant replies aloud"
                description="Uses the browser speech option when available."
                checked={draft.accessibility.voiceReadAloud}
                onChange={(value) => setAccessibility('voiceReadAloud', value)}
              />
              <p className="text-[11px] text-ink-400">
                These preferences apply when effects are enabled after saving. They are stored in this
                browser only.
              </p>
            </CardContent>
          </Card>
        </div>

        <aside className="space-y-5">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Globe className="h-4 w-4 text-forest-700" /> Language
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid gap-2">
                {([
                  { value: 'en', label: 'English', sample: 'Good morning' },
                  { value: 'ta', label: 'தமிழ் (Tamil)', sample: 'காலை வணக்கம்' },
                  { value: 'tanglish', label: 'Tanglish', sample: 'Kaalai vanakkam' },
                ] as const).map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => setDraft({ ...draft, language: option.value })}
                    aria-pressed={draft.language === option.value}
                    className={
                      draft.language === option.value
                        ? 'flex min-h-12 items-center justify-between rounded-xl border-2 border-forest-700 bg-forest-50 px-3 text-left'
                        : 'flex min-h-12 items-center justify-between rounded-xl border border-ink-900/10 bg-white px-3 text-left hover:bg-paper'
                    }
                  >
                    <span>
                      <span className="block text-sm font-medium text-ink-900">{option.label}</span>
                      <span className="tamil-text block text-[11px] text-ink-500">{option.sample}</span>
                    </span>
                    {draft.language === option.value ? (
                      <span className="flex h-5 w-5 items-center justify-center rounded-full bg-forest-700 text-white">
                        <Check className="h-3 w-3" />
                      </span>
                    ) : null}
                  </button>
                ))}
              </div>
              <p className="mt-2 text-[11px] text-ink-400">
                Current interface language:{' '}
                {language === 'ta' ? 'Tamil' : language === 'tanglish' ? 'Tanglish' : 'English'}. Save to
                apply.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-forest-700" /> Notifications
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {(
                [
                  ['schemes', 'New scheme recommendations'],
                  ['documents', 'Missing document reminders'],
                  ['services', 'Ration and LPG reminders'],
                  ['grievances', 'Grievance status updates'],
                ] as [keyof NotificationPreferences, string][]
              ).map(([key, label]) => (
                <SettingRow
                  key={key}
                  title={label}
                  checked={draft.notificationPrefs[key]}
                  onChange={(value) => setNotificationPref(key, value)}
                  compact
                />
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-forest-700" /> Privacy and consent
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <SettingRow
                title="Data use consent accepted"
                checked={draft.consent.dataUseAccepted}
                onChange={(value) => setDraft({ ...draft, consent: { ...draft.consent, dataUseAccepted: value } })}
                compact
              />
              <SettingRow
                title="Share complaint with officer view"
                checked={draft.consent.shareWithOfficer}
                onChange={(value) => setDraft({ ...draft, consent: { ...draft.consent, shareWithOfficer: value } })}
                compact
              />
              <SettingRow
                title="Anonymous usage analytics"
                checked={draft.consent.analyticsOptIn}
                onChange={(value) => setDraft({ ...draft, consent: { ...draft.consent, analyticsOptIn: value } })}
                compact
              />
              <div className="rounded-xl bg-paper p-3">
                <p className="text-[11px] leading-relaxed text-ink-500">
                  No real Aadhaar number, identity file, biometric or precise GPS location is collected.
                  {draft.consent.consentDate ? ` Consent recorded ${new Date(draft.consent.consentDate).toLocaleDateString('en-IN')}.` : ''}
                </p>
              </div>
              <Button variant="outline" size="sm" onClick={() => void save()} disabled={saving} className="w-full">
                Save privacy settings
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <UserRound className="h-4 w-4 text-forest-700" /> Account
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="rounded-xl border border-ink-900/10 bg-paper/70 p-3">
                <p className="text-sm font-semibold text-ink-900">{session?.user.name ?? draft.name}</p>
                <p className="mt-0.5 truncate text-xs text-ink-500">{session?.user.email}</p>
                <p className="truncate text-xs text-ink-500">{session?.user.phone}</p>
                <Badge variant="muted" className="mt-2">
                  Citizen account
                </Badge>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <Badge variant="muted">{activeDocuments.length} document records</Badge>
                <Badge variant="muted">{draft.household.householdSize || 0} household members</Badge>
              </div>
              <Button
                variant="outline"
                size="sm"
                className="w-full justify-start"
                onClick={() => navigate('/onboarding')}
              >
                <NotebookPen /> Update profile details
              </Button>
              <Button
                variant="ghost"
                size="sm"
                className="w-full justify-start text-red-700 hover:bg-red-50 hover:text-red-800"
                onClick={logout}
              >
                <LogOut /> Sign out
              </Button>
            </CardContent>
          </Card>

        </aside>
      </div>

      <div className="flex justify-end">
        <Button onClick={() => void save()} size="lg" disabled={saving}>
          <Check /> Save changes
        </Button>
      </div>

    </div>
  )
}

function SettingRow({
  title,
  description,
  checked,
  onChange,
  compact = false,
}: {
  title: string
  description?: string
  checked: boolean
  onChange: (checked: boolean) => void
  compact?: boolean
}) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div>
        <p className={compact ? 'text-xs font-medium text-ink-900' : 'text-sm font-medium text-ink-900'}>
          {title}
        </p>
        {description ? <p className="mt-0.5 text-xs leading-relaxed text-ink-500">{description}</p> : null}
      </div>
      <Switch checked={checked} onCheckedChange={onChange} aria-label={title} />
    </div>
  )
}
