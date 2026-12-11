import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import {
  Accessibility,
  Building2,
  Check,
  Globe,
  NotebookPen,
  RotateCcw,
  ShieldCheck,
  Trash2,
  UserRound,
} from 'lucide-react'
import { PageHeader } from '../components/shared/PageHeader'
import { DemoBadge, DemoNotice } from '../components/shared/DemoBadge'
import { ConfirmDialog } from '../components/shared/ConfirmDialog'
import { Button } from '../components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card'
import { Input } from '../components/ui/input'
import { Label } from '../components/ui/label'
import { Select } from '../components/ui/select'
import { Switch } from '../components/ui/switch'
import { Separator } from '../components/ui/separator'
import { Badge } from '../components/ui/badge'
import { useAppStore } from '../store/useAppStore'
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

export function ProfilePage() {
  const navigate = useNavigate()
  const citizen = useAppStore((state) => state.citizen)
  const language = useAppStore((state) => state.language)
  const documents = useAppStore((state) => state.documents)
  const updateCitizen = useAppStore((state) => state.updateCitizen)
  const setLanguage = useAppStore((state) => state.setLanguage)
  const setRole = useAppStore((state) => state.setRole)
  const resetDemo = useAppStore((state) => state.resetDemo)

  const [draft, setDraft] = useState<CitizenProfile>({
    ...citizen,
    household: { ...citizen.household, circumstances: [...citizen.household.circumstances] },
    consent: { ...citizen.consent },
    accessibility: { ...citizen.accessibility },
    notificationPrefs: { ...citizen.notificationPrefs },
  })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [resetOpen, setResetOpen] = useState(false)

  const districts = draft.state ? DISTRICTS_BY_STATE[draft.state] ?? [] : []

  const save = () => {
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
    updateCitizen(draft)
    setLanguage(draft.language)
    toast.success('Profile saved', { description: 'Your demo profile and preferences are updated.' })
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
        title="Your demo profile"
        description="Edit household details, language, notifications, accessibility and consent. Nothing is sent to a government system."
        actions={
          <>
            <DemoBadge label="Fictional profile" />
            <Button size="sm" onClick={save}>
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
                Current interface language: {language === 'ta' ? 'Tamil' : 'English'}. Save to apply.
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
                title="Demo data use accepted"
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
                title="Anonymous prototype analytics"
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
              <Button variant="outline" size="sm" onClick={save} className="w-full">
                Save privacy settings
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Building2 className="h-4 w-4 text-forest-700" /> Demo roles
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <p className="text-xs leading-relaxed text-ink-500">
                Both roles share the same demo data. Officer status changes appear in your citizen
                timeline.
              </p>
              <Button
                variant="outline"
                size="sm"
                className="w-full justify-start"
                onClick={() => {
                  setRole('officer')
                  navigate('/officer')
                }}
              >
                <Building2 /> Open municipal officer console
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="w-full justify-start"
                onClick={() => {
                  setRole('citizen')
                  navigate('/app/dashboard')
                }}
              >
                <UserRound /> Continue as citizen
              </Button>
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <Badge variant="muted">{activeDocuments.length} document records</Badge>
                <Badge variant="muted">Demo profile</Badge>
              </div>
            </CardContent>
          </Card>

          <Card className="border-red-200">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-red-800">
                <Trash2 className="h-4 w-4" /> Demo data
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-xs leading-relaxed text-ink-500">
                Reset actions, complaints, saved schemes, notifications and the profile to the original
                demo state.
              </p>
              <div className="mt-3 flex flex-col gap-2">
                <Button variant="outline" size="sm" onClick={() => setResetOpen(true)}>
                  <RotateCcw /> Reset all demo data
                </Button>
                <Button variant="ghost" size="sm" onClick={() => navigate('/onboarding')}>
                  Rebuild profile from scratch
                </Button>
              </div>
            </CardContent>
          </Card>

          <DemoNotice />
        </aside>
      </div>

      <div className="flex justify-end">
        <Button onClick={save} size="lg">
          <Check /> Save changes
        </Button>
      </div>

      <ConfirmDialog
        open={resetOpen}
        onOpenChange={setResetOpen}
        title="Reset all demo data?"
        description="This clears this browser's demo state and restores the sample profile, documents, complaints and notifications. It cannot be undone."
        confirmLabel="Reset demo"
        tone="danger"
        onConfirm={() => {
          resetDemo()
          setResetOpen(false)
          toast.success('Demo data reset')
          navigate('/app/dashboard')
        }}
      />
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
