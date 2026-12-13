import { useCallback, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import {
  ArrowRight,
  Bell,
  CalendarClock,
  ChevronRight,
  Clock,
  FileWarning,
  Landmark,
  ListChecks,
  Megaphone,
  Mic,
  Send,
  ShoppingBasket,
  UserRound,
  Wallet,
  Flame,
  Sparkles,
} from 'lucide-react'
import { Button } from '../components/ui/button'
import { Card, CardContent } from '../components/ui/card'
import { Badge } from '../components/ui/badge'
import { Skeleton } from '../components/ui/skeleton'
import { EligibilityBadge, DocumentStatusBadge, GrievanceStatusBadge } from '../components/shared/StatusBadge'
import { EmptyState } from '../components/shared/EmptyState'
import { useAppStore } from '../store/useAppStore'
import { useAsyncData } from '../hooks/useAsyncData'
import { getRecommendationPlan } from '../services/schemes.service'
import { DOCUMENT_META_MAP, HUB_DOCUMENTS } from '../mocks/documents'
import { SAMPLE_LPG, SAMPLE_RATION } from '../mocks/services'
import { daysUntil, formatDate, formatDateTime, relativeTime } from '../lib/utils'
import { schemeText } from '../lib/schemeText'
import { cn } from '../lib/utils'
import { useVoiceDictation } from '../lib/speech'
import type { DocumentType } from '../types'

const quickAccess = [
  { labelKey: 'quickBenefits', to: '/app/schemes', icon: Landmark, tone: 'bg-forest-50 text-forest-800' },
  { labelKey: 'quickDocuments', to: '/app/documents', icon: Wallet, tone: 'bg-emeraldteal-50 text-emeraldteal-800' },
  { labelKey: 'quickCivic', to: '/app/civic', icon: Megaphone, tone: 'bg-amber-50 text-amber-800' },
  { labelKey: 'quickRation', to: '/app/services?tab=ration', icon: ShoppingBasket, tone: 'bg-emeraldteal-50 text-emeraldteal-800' },
  { labelKey: 'quickLpg', to: '/app/services?tab=lpg', icon: Flame, tone: 'bg-amber-50 text-amber-800' },
  { labelKey: 'quickActivity', to: '/app/activity', icon: ListChecks, tone: 'bg-forest-50 text-forest-800' },
]

export function DashboardPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [prompt, setPrompt] = useState('')

  const citizen = useAppStore((state) => state.citizen)
  const documents = useAppStore((state) => state.documents)
  const grievances = useAppStore((state) => state.grievances)
  const actions = useAppStore((state) => state.actions)
  const savedSchemeIds = useAppStore((state) => state.savedSchemeIds)
  const language = useAppStore((state) => state.language)
  const linkedUtilities = useAppStore((state) => state.linkedUtilities)
  const tamil = language === 'ta'

  const availableDocs = useMemo(
    () =>
      documents
        .filter((doc) => doc.status === 'verified' || doc.status === 'available')
        .map((doc) => doc.type),
    [documents],
  )

  const loader = useCallback(
    () => getRecommendationPlan(citizen, availableDocs),
    [citizen, availableDocs],
  )
  const { data: plan, loading } = useAsyncData(loader, [citizen, availableDocs])
  const recommendations = plan?.items ?? null
  const nextAction = plan?.nextAction ?? null

  const eligible = (recommendations ?? []).filter((item) => item.result.status === 'eligible')
  const moreInfo = (recommendations ?? []).filter((item) => item.result.status === 'more-info')
  const topMatches = [...eligible, ...moreInfo].slice(0, 3)

  const pendingDocs = HUB_DOCUMENTS.filter((doc) =>
    documents.some((record) => record.type === doc.type && (record.status === 'missing' || record.status === 'expired')),
  )
  const myComplaints = grievances.filter((item) => item.citizenId === citizen.id)
  const activeComplaints = myComplaints.filter((item) => item.status !== 'resolved').slice(0, 3)
  const priorityActions = actions
    .filter((action) => action.status !== 'done' && action.priority !== 'low')
    .slice(0, 3)

  const recentActivity = useMemo(
    () =>
      myComplaints
        .flatMap((item) =>
          item.timeline.map((entry) => ({
            id: `${item.id}-${entry.at}-${entry.status}`,
            title: item.title,
            reference: item.reference,
            status: entry.status,
            note: entry.note,
            at: entry.at,
            to: '/app/activity',
          })),
        )
        .sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime())
        .slice(0, 4),
    [myComplaints],
  )

  const greeting = t('dashboard.greeting', { name: citizen.name.split(' ')[0] || 'citizen' })

  const submitPrompt = () => {
    if (!prompt.trim()) {
      toast.error(t('dashboard.askFirst'), { description: t('dashboard.askFirstBody') })
      return
    }
    navigate('/app/assistant', { state: { prompt: prompt.trim() } })
  }

  const { listening, toggle: toggleVoice } = useVoiceDictation(language, setPrompt)

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <p className="eyebrow">{t('dashboard.citizenDashboard')}</p>
          </div>
          <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-ink-900 sm:text-[28px]">
            {greeting}
          </h1>
          <p className="mt-1 text-sm text-ink-500">{t('dashboard.subtitle')}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline" size="sm">
            <Link to="/app/profile">
              <UserRound /> {citizen.district || t('dashboard.setDistrict')}, {citizen.state || t('dashboard.india')}
            </Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link to="/app/notifications">
              <Bell /> {t('dashboard.alerts')}
            </Link>
          </Button>
        </div>
      </div>

      <section className="overflow-hidden rounded-2xl bg-forest-900 text-white shadow-soft">
        <div className="grid gap-5 p-5 sm:p-6 lg:grid-cols-[1.35fr_0.65fr]">
          <div>
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/10">
                <Sparkles className="h-4 w-4 text-amber-300" />
              </span>
              <h2 className="text-base font-semibold text-white">{t('dashboard.askTitle')}</h2>
              <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-medium">
                English · தமிழ் · Tanglish
              </span>
            </div>
            <p className="mt-2 text-sm text-forest-100/80">{t('dashboard.askSubtitle')}</p>
            <div className="mt-4 flex items-center gap-2 rounded-xl bg-white p-1.5 shadow-sm">
              <button
                type="button"
                onClick={toggleVoice}
                className={cn(
                  'flex h-10 w-10 shrink-0 items-center justify-center rounded-lg transition',
                  listening
                    ? 'bg-amber-600 text-white animate-pulse-soft'
                    : 'bg-forest-50 text-forest-800 hover:bg-forest-100',
                )}
                aria-label={t('dashboard.startVoice')}
                aria-pressed={listening}
              >
                <Mic className="h-4 w-4" />
              </button>
              <input
                value={prompt}
                onChange={(event) => setPrompt(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') submitPrompt()
                }}
                placeholder={t('dashboard.askPlaceholder')}
                aria-label={t('dashboard.askAssistantLabel')}
                className="h-10 min-w-0 flex-1 bg-transparent px-2 text-sm text-ink-900 outline-none placeholder:text-ink-400"
              />
              <Button size="sm" onClick={submitPrompt} className="shrink-0">
                <Send /> <span className="hidden sm:inline">{t('dashboard.send')}</span>
              </Button>
            </div>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {[
                t('dashboard.suggestion1'),
                t('dashboard.suggestion2'),
                t('dashboard.suggestion3'),
              ].map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  onClick={() => setPrompt(suggestion)}
                  className="rounded-full border border-white/20 px-2.5 py-1 text-[11px] text-forest-50 transition hover:bg-white/10"
                >
                  {suggestion}
                </button>
              ))}
            </div>
          </div>
          <div className="rounded-xl border border-white/10 bg-white/[0.06] p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-emeraldteal-300">
              {t('dashboard.nextBestAction')}
            </p>
            <p className="mt-2 text-sm font-semibold text-white">
              {nextAction?.title ?? priorityActions[0]?.title ?? t('dashboard.defaultNextTitle')}
            </p>
            <p className="mt-1 text-xs leading-relaxed text-forest-100/75">
              {nextAction?.description ??
                priorityActions[0]?.description ??
                t('dashboard.defaultNextBody')}
            </p>
            <Button
              asChild
              size="sm"
              className="mt-3 w-full bg-white text-forest-800 hover:bg-forest-50"
            >
              <Link to={nextAction?.to ?? priorityActions[0]?.to ?? '/app/documents'}>
                {t('dashboard.doThisNow')} <ArrowRight />
              </Link>
            </Button>
          </div>
        </div>
      </section>

      {priorityActions.length ? (
        <section aria-labelledby="next-steps">
          <div className="mb-3 flex items-end justify-between">
            <h2 id="next-steps" className="text-base font-semibold text-ink-900">
              {t('dashboard.nextActions')}
            </h2>
            <Link to="/app/activity" className="link-quiet text-xs font-semibold">
              {t('common.viewAll')}
            </Link>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            {priorityActions.map((action) => (
              <Link
                key={action.id}
                to={action.to}
                className="group flex flex-col rounded-2xl border border-ink-900/10 bg-white p-4 transition hover:border-forest-200 hover:shadow-soft"
              >
                <div className="flex items-center justify-between">
                  <Badge variant={action.priority === 'high' ? 'warning' : 'outline'} className="capitalize">
                    {t(`priority.${action.priority}`)}
                  </Badge>
                  <ChevronRight className="h-4 w-4 text-ink-400 transition group-hover:translate-x-0.5 group-hover:text-forest-700" />
                </div>
                <p className="mt-2.5 text-sm font-semibold text-ink-900">{action.title}</p>
                <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-ink-500">{action.description}</p>
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      <div className="grid gap-5 lg:grid-cols-[1.4fr_0.9fr]">
        <section aria-labelledby="schemes-for-you">
          <div className="mb-3 flex items-end justify-between">
            <div>
              <h2 id="schemes-for-you" className="text-base font-semibold text-ink-900">
                {t('dashboard.eligibleSchemes')}
              </h2>
              <p className="mt-0.5 text-xs text-ink-500">{t('dashboard.preliminaryNote')}</p>
            </div>
            <Link to="/app/schemes" className="link-quiet text-xs font-semibold">
              {t('common.viewAll')}
            </Link>
          </div>
          <div className="space-y-3">
            {loading
              ? Array.from({ length: 3 }).map((_, index) => (
                  <div key={index} className="surface p-4">
                    <Skeleton className="h-4 w-2/3" />
                    <Skeleton className="mt-2 h-3 w-full" />
                    <Skeleton className="mt-1.5 h-3 w-5/6" />
                  </div>
                ))
              : topMatches.map(({ scheme, result }) => {
                  const missingDocs = scheme.requiredDocuments.filter((doc) => !availableDocs.includes(doc))
                  const text = schemeText(scheme, tamil)
                  return (
                    <Card key={scheme.id} className="transition hover:border-forest-200 hover:shadow-lift">
                      <CardContent className="p-4">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <Link
                                to={`/app/schemes/${scheme.id}`}
                                className="text-sm font-semibold text-ink-900 hover:text-forest-800"
                              >
                                {text.name}
                              </Link>
                              {savedSchemeIds.includes(scheme.id) ? (
                                <Badge variant="muted">{t('dashboard.saved')}</Badge>
                              ) : null}
                            </div>
                            <p className="mt-0.5 text-xs text-ink-500">
                              {scheme.benefitAmount} ·{' '}
                              {t('dashboard.schemeLevel', {
                                level: scheme.category === 'central' ? t('schemes.central') : t('schemes.state'),
                              })}
                            </p>
                          </div>
                          <EligibilityBadge status={result.status} />
                        </div>
                        <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-ink-500">{text.summary}</p>
                        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                          <p className="text-[11px] text-ink-500">
                            {missingDocs.length
                              ? t('dashboard.documentsToAdd', { count: missingDocs.length })
                              : t('dashboard.allDocsReady')}
                          </p>
                          <Button asChild size="sm" variant="secondary">
                            <Link to={`/app/schemes/${scheme.id}`}>
                              {t('dashboard.reviewScheme')} <ArrowRight />
                            </Link>
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  )
                })}
            {!loading && topMatches.length === 0 ? (
              <EmptyState
                title={t('dashboard.noMatchingSchemes')}
                description={t('dashboard.noMatchingBody')}
                action={
                  <Button asChild size="sm">
                    <Link to="/app/profile">{t('dashboard.updateProfile')}</Link>
                  </Button>
                }
              />
            ) : null}
          </div>
        </section>

        <aside className="space-y-5">
          <section aria-labelledby="pending-documents">
            <div className="mb-3 flex items-end justify-between">
              <h2 id="pending-documents" className="text-base font-semibold text-ink-900">
                {t('dashboard.pendingDocuments')}
              </h2>
              <Link to="/app/documents" className="link-quiet text-xs font-semibold">
                {t('common.viewAll')}
              </Link>
            </div>
            <Card>
              <CardContent className="space-y-3 p-4">
                {pendingDocs.length === 0 ? (
                  <p className="text-sm text-ink-500">{t('dashboard.allCoreDocs')}</p>
                ) : (
                  pendingDocs.slice(0, 3).map((doc) => {
                    const record = documents.find((item) => item.type === doc.type)
                    return (
                      <div key={doc.type} className="flex items-start gap-3">
                        <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-700">
                          <FileWarning className="h-4 w-4" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <p className="truncate text-sm font-medium text-ink-900">
                              {tamil ? doc.labelTa : doc.label}
                            </p>
                            {record ? <DocumentStatusBadge status={record.status} /> : null}
                          </div>
                          <p className="mt-0.5 line-clamp-1 text-xs text-ink-500">{record?.note}</p>
                        </div>
                      </div>
                    )
                  })
                )}
                <Button asChild variant="outline" size="sm" className="w-full">
                  <Link to="/app/documents">{t('dashboard.openDocumentHub')}</Link>
                </Button>
              </CardContent>
            </Card>
          </section>

          <section aria-labelledby="reminders">
            <h2 id="reminders" className="mb-3 text-base font-semibold text-ink-900">
              {t('dashboard.reminders')}
            </h2>
            <Card>
              <CardContent className="space-y-3 p-4">
                {linkedUtilities.ration ? (
                  <ReminderRow
                    icon={ShoppingBasket}
                    title={t('dashboard.rationCollection')}
                    detail={`${SAMPLE_RATION.distributionMonth} · ${SAMPLE_RATION.shop.name}`}
                    meta={t('dashboard.daysLeft', { count: daysUntil(SAMPLE_RATION.reminderDate) })}
                    to="/app/services?tab=ration"
                  />
                ) : null}
                {linkedUtilities.lpg ? (
                  <ReminderRow
                    icon={Flame}
                    title={t('dashboard.lpgRefill')}
                    detail={`${t('dashboard.lastRefill', {
                      date: formatDate(SAMPLE_LPG.lastRefill?.deliveredOn ?? ''),
                    })} · ${SAMPLE_LPG.provider}`}
                    meta={t('dashboard.daysLeft', {
                      count: daysUntil(SAMPLE_LPG.estimatedNextRefill),
                    })}
                    to="/app/services?tab=lpg"
                  />
                ) : null}
                <ReminderRow
                  icon={CalendarClock}
                  title={t('dashboard.incomeCertificate')}
                  detail={
                    documents.find((doc) => doc.type === 'income-certificate')?.expiresOn
                      ? t('dashboard.validUntil', {
                          date: formatDate(
                            documents.find((doc) => doc.type === 'income-certificate')!.expiresOn!,
                          ),
                        })
                      : t('dashboard.checkValidity')
                  }
                  meta={t('dashboard.savedRecord')}
                  to="/app/documents"
                />
              </CardContent>
            </Card>
          </section>

        </aside>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <section aria-labelledby="complaints">
          <div className="mb-3 flex items-end justify-between">
            <h2 id="complaints" className="text-base font-semibold text-ink-900">
              {t('dashboard.activeComplaints')}
            </h2>
            <Link to="/app/activity" className="link-quiet text-xs font-semibold">
              {t('common.viewAll')}
            </Link>
          </div>
          <Card>
            <CardContent className="space-y-3 p-4">
              {activeComplaints.length === 0 ? (
                <EmptyState
                  className="border-0 bg-transparent py-6"
                  icon={Megaphone}
                  title={t('dashboard.noActiveComplaints')}
                  description={t('dashboard.noActiveBody')}
                  action={
                    <Button asChild size="sm">
                      <Link to="/app/civic">{t('dashboard.reportIssue')}</Link>
                    </Button>
                  }
                />
              ) : (
                activeComplaints.map((complaint) => (
                  <Link
                    key={complaint.id}
                    to="/app/activity"
                    className="block rounded-xl border border-ink-900/10 p-3 transition hover:border-forest-200 hover:bg-paper"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-medium text-ink-900">{complaint.title}</p>
                      <GrievanceStatusBadge status={complaint.status} />
                    </div>
                    <p className="mt-1 text-xs text-ink-500">
                      {complaint.reference} · {complaint.location.ward} · {relativeTime(complaint.updatedAt)}
                    </p>
                  </Link>
                ))
              )}
            </CardContent>
          </Card>
        </section>

        <section aria-labelledby="recent-activity">
          <div className="mb-3 flex items-end justify-between">
            <h2 id="recent-activity" className="text-base font-semibold text-ink-900">
              {t('dashboard.recentActivity')}
            </h2>
          </div>
          <Card>
            <CardContent className="p-4">
              <ol className="relative space-y-4 border-l border-ink-900/10 pl-4">
                {recentActivity.map((activity) => (
                  <li key={activity.id} className="relative">
                    <span className="absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full border-2 border-white bg-emeraldteal-600" />
                    <p className="text-sm font-medium text-ink-900">{activity.title}</p>
                    <p className="text-xs text-ink-500">
                      {activity.note}
                    </p>
                    <p className="mt-0.5 flex items-center gap-1 text-[11px] text-ink-400">
                      <Clock className="h-3 w-3" /> {formatDateTime(activity.at)}
                    </p>
                  </li>
                ))}
                {recentActivity.length === 0 ? (
                  <li className="text-sm text-ink-500">{t('dashboard.activityEmpty')}</li>
                ) : null}
              </ol>
              <Link
                to="/app/activity"
                className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-forest-800 hover:underline"
              >
                {t('dashboard.openActionCentre')} <ArrowRight className="h-3 w-3" />
              </Link>
            </CardContent>
          </Card>
        </section>
      </div>

      <section aria-labelledby="quick-access">
        <h2 id="quick-access" className="mb-3 text-base font-semibold text-ink-900">
          {t('dashboard.quickAccess')}
        </h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {quickAccess.map((item) => {
            const Icon = item.icon
            return (
              <Link
                key={item.labelKey}
                to={item.to}
                className="group flex min-h-[104px] flex-col items-start justify-between rounded-2xl border border-ink-900/10 bg-white p-4 transition hover:border-forest-200 hover:shadow-soft"
              >
                <span className={cn('flex h-9 w-9 items-center justify-center rounded-xl', item.tone)}>
                  <Icon className="h-4.5 w-4.5" />
                </span>
                <span className="mt-3 text-xs font-semibold leading-snug text-ink-900 group-hover:text-forest-800">
                  {t(`dashboard.${item.labelKey}`)}
                </span>
              </Link>
            )
          })}
        </div>
      </section>

      <div className="text-xs text-ink-500">
        {t('dashboard.profileUpdated')} · {formatDate(new Date().toISOString())} ·{' '}
        {t('dashboard.docTypesAvailable', { count: citizen.documents.length })}{' '}
        {t('dashboard.pendingTypes', {
          count: (Object.keys(DOCUMENT_META_MAP) as DocumentType[]).length - citizen.documents.length,
        })}
      </div>
    </div>
  )
}

function ReminderRow({
  icon: Icon,
  title,
  detail,
  meta,
  to,
}: {
  icon: React.ComponentType<{ className?: string }>
  title: string
  detail: string
  meta: string
  to: string
}) {
  return (
    <Link to={to} className="flex items-start gap-3 rounded-xl p-1 transition hover:bg-paper">
      <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-forest-50 text-forest-700">
        <Icon className="h-4 w-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center justify-between gap-2">
          <span className="truncate text-sm font-medium text-ink-900">{title}</span>
          <span className="shrink-0 text-[10px] font-semibold text-amber-700">{meta}</span>
        </span>
        <span className="mt-0.5 block line-clamp-1 text-xs text-ink-500">{detail}</span>
      </span>
    </Link>
  )
}
