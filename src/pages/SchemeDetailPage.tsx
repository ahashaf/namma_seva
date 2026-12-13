import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import {
  AlertCircle,
  ArrowLeft,
  Bookmark,
  BookmarkCheck,
  CheckCircle2,
  ClipboardList,
  ExternalLink,
  Info,
  ListChecks,
  Loader2,
  MapPin,
  ShieldAlert,
  XCircle,
} from 'lucide-react'
import { PageHeader } from '../components/shared/PageHeader'
import { EligibilityBadge } from '../components/shared/StatusBadge'
import { ErrorState } from '../components/shared/ErrorState'
import { SchemeDocumentChecklist } from '../components/documents/SchemeDocumentChecklist'
import { Button } from '../components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card'
import { Badge } from '../components/ui/badge'
import { Progress } from '../components/ui/progress'
import { Separator } from '../components/ui/separator'
import { Skeleton } from '../components/ui/skeleton'
import { useAppStore } from '../store/useAppStore'
import { getScheme } from '../services/schemes.service'
import { assessScheme, readinessFor } from '../lib/eligibility'
import { ruleLabel, schemeText } from '../lib/schemeText'
import { formatDate, uid } from '../lib/utils'
import type { Scheme } from '../types'

export function SchemeDetailPage() {
  const { t } = useTranslation()
  const { schemeId = '' } = useParams()
  const language = useAppStore((state) => state.language)
  const citizen = useAppStore((state) => state.citizen)
  const documents = useAppStore((state) => state.documents)
  const savedSchemeIds = useAppStore((state) => state.savedSchemeIds)
  const toggleSavedScheme = useAppStore((state) => state.toggleSavedScheme)
  const addAction = useAppStore((state) => state.addAction)

  const [scheme, setScheme] = useState<Scheme | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [checking, setChecking] = useState(false)
  const [checkedAt, setCheckedAt] = useState<string | null>(null)
  const tamil = language === 'ta'

  useEffect(() => {
    let active = true
    setLoading(true)
    setError(null)
    setScheme(null)
    getScheme(schemeId)
      .then((result) => {
        if (!active) return
        if (!result) setError(t('scheme.notFound'))
        else setScheme(result)
      })
      .catch(() => {
        if (active) setError(t('scheme.loadFailed'))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
    // The message only changes with the language.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [schemeId, language])

  const availableDocs = useMemo(
    () =>
      documents
        .filter((doc) => doc.status === 'verified' || doc.status === 'available')
        .map((doc) => doc.type),
    [documents],
  )
  const expiredDocs = documents.filter((doc) => doc.status === 'expired').map((doc) => doc.type)

  const result = useMemo(
    () => (scheme ? assessScheme(scheme, citizen, availableDocs) : null),
    [scheme, citizen, availableDocs],
  )
  const readiness = useMemo(
    () => (scheme ? readinessFor(scheme, availableDocs, expiredDocs) : null),
    [scheme, availableDocs, expiredDocs],
  )

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-5 w-32" />
        <Skeleton className="h-9 w-2/3" />
        <Skeleton className="h-4 w-full max-w-xl" />
        <div className="grid gap-4 lg:grid-cols-[1.5fr_0.9fr]">
          <Skeleton className="h-80" />
          <Skeleton className="h-80" />
        </div>
      </div>
    )
  }

  if (error || !scheme || !result || !readiness) {
    return (
      <div className="space-y-4">
        <Button asChild variant="ghost" size="sm">
          <Link to="/app/schemes">
            <ArrowLeft /> {t('scheme.backToSchemes')}
          </Link>
        </Button>
        <ErrorState title={t('scheme.notAvailable')} description={error ?? t('scheme.notFound')} />
      </div>
    )
  }

  const text = schemeText(scheme, tamil)
  const saved = savedSchemeIds.includes(scheme.id)
  const metCount = result.met.length
  const totalCriteria = scheme.rules.length
  const criteriaProgress = totalCriteria ? Math.round((metCount / totalCriteria) * 100) : 100

  const recheck = () => {
    setChecking(true)
    window.setTimeout(() => {
      setChecking(false)
      setCheckedAt(new Date().toISOString())
      toast.success(t('scheme.checkRefreshed'), { description: t('scheme.checkRefreshedBody') })
    }, 800)
  }

  const trackPreparation = () => {
    addAction({
      id: uid('act'),
      title: t('scheme.trackPreparation'),
      description: readiness.nextSteps[0],
      category: 'scheme',
      priority: result.status === 'eligible' ? 'medium' : 'low',
      status: 'pending',
      dueDate: new Date(Date.now() + 7 * 86400_000).toISOString(),
      to: '/app/documents',
      createdAt: new Date().toISOString(),
    })
    toast.success(t('scheme.addedToActions'), { description: t('scheme.addedToActionsBody') })
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button asChild variant="ghost" size="sm">
          <Link to="/app/schemes">
            <ArrowLeft /> {t('scheme.backToSchemes')}
          </Link>
        </Button>
        <div className="flex items-center gap-2">
          <Button
            variant={saved ? 'secondary' : 'outline'}
            size="sm"
            onClick={() => {
              toggleSavedScheme(scheme.id)
              toast.success(saved ? t('scheme.removedToast') : t('scheme.savedToast'))
            }}
          >
            {saved ? <BookmarkCheck /> : <Bookmark />}{' '}
            {saved ? t('scheme.saved') : t('scheme.save')}
          </Button>
          <Button asChild variant="outline" size="sm">
            <a href={scheme.officialSource.url} target="_blank" rel="noreferrer noopener">
              {t('scheme.officialSource')} <ExternalLink />
            </a>
          </Button>
        </div>
      </div>

      <PageHeader
        eyebrow={`${scheme.category === 'central' ? t('scheme.central') : t('scheme.state', { state: scheme.state })} · ${scheme.domain}`}
        title={text.name}
        description={text.summary}
      />
      {tamil ? null : <p className="tamil-text -mt-2 text-sm text-ink-500">{scheme.nameTa}</p>}

      <div className="grid gap-5 lg:grid-cols-[1.55fr_0.85fr]">
        <div className="space-y-5">
          <Card>
            <CardHeader className="pb-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle>{t('scheme.preliminary')}</CardTitle>
                <EligibilityBadge status={result.status} />
              </div>
            </CardHeader>
            <CardContent>
              <p className="text-sm leading-relaxed text-ink-700">{result.explanation}</p>

              <div className="mt-4 rounded-xl bg-paper p-3.5">
                <div className="flex items-center justify-between text-xs font-medium text-ink-600">
                  <span>{t('scheme.criteriaMet')}</span>
                  <span>
                    {metCount} {t('scheme.of')} {totalCriteria}
                  </span>
                </div>
                <Progress value={criteriaProgress} className="mt-2" />
              </div>

              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <div>
                  <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-green-800">
                    <CheckCircle2 className="h-3.5 w-3.5" /> {t('scheme.whatFits')}
                  </h3>
                  <ul className="mt-2 space-y-1.5">
                    {result.met.length ? (
                      result.met.map((item) => (
                        <li key={item} className="flex items-start gap-1.5 text-xs text-ink-600">
                          <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-green-600" />
                          {ruleLabel(item, tamil)}
                        </li>
                      ))
                    ) : (
                      <li className="text-xs text-ink-500">{t('scheme.noCriteriaMet')}</li>
                    )}
                  </ul>
                </div>
                <div>
                  <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-red-800">
                    <XCircle className="h-3.5 w-3.5" /> {t('scheme.whatDoesNotFit')}
                  </h3>
                  <ul className="mt-2 space-y-1.5">
                    {result.unmet.length ? (
                      result.unmet.map((item) => (
                        <li key={item} className="flex items-start gap-1.5 text-xs text-ink-600">
                          <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-red-500" />
                          {ruleLabel(item, tamil)}
                        </li>
                      ))
                    ) : (
                      <li className="text-xs text-ink-500">{t('scheme.noFailedCriteria')}</li>
                    )}
                  </ul>
                </div>
              </div>

              {result.missingInfo.length ? (
                <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3.5">
                  <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-amber-900">
                    <AlertCircle className="h-3.5 w-3.5" /> {t('scheme.informationMissing')}
                  </h3>
                  <ul className="mt-2 space-y-1.5">
                    {result.missingInfo.map((item) => (
                      <li key={item} className="text-xs text-amber-900">
                        {ruleLabel(item, tamil)}
                      </li>
                    ))}
                  </ul>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    <Button asChild size="sm" variant="outline">
                      <Link to="/app/profile">{t('scheme.addInformation')}</Link>
                    </Button>
                    <Button asChild size="sm" variant="outline">
                      <Link to="/app/documents">{t('scheme.addDocuments')}</Link>
                    </Button>
                  </div>
                </div>
              ) : null}

              <div className="mt-4 flex flex-wrap items-center gap-2">
                <Button size="sm" onClick={recheck} disabled={checking}>
                  {checking ? <Loader2 className="animate-spin" /> : <ListChecks />}
                  {checking ? t('scheme.checking') : t('scheme.checkAgain')}
                </Button>
                <Button size="sm" variant="outline" onClick={trackPreparation}>
                  <ClipboardList /> {t('scheme.trackPreparation')}
                </Button>
                <span className="text-[11px] text-ink-400">
                  {checkedAt
                    ? t('scheme.checkedOn', { date: formatDate(checkedAt) })
                    : t('scheme.lastCheck', { date: formatDate(result.checkedAt) })}
                </span>
              </div>

              {result.status === 'eligible' ? (
                <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-[11px] leading-relaxed text-amber-900">
                  <ShieldAlert className="mr-1 inline h-3 w-3" /> {t('scheme.disclaimer')}
                </p>
              ) : null}
            </CardContent>
          </Card>

          <Card id="documents">
            <CardHeader>
              <CardTitle>{t('application.requiredDocuments')}</CardTitle>
            </CardHeader>
            <CardContent>
              <SchemeDocumentChecklist scheme={scheme} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>{t('scheme.howToApply')}</CardTitle>
            </CardHeader>
            <CardContent>
              <ol className="space-y-3">
                {text.steps.map((step, index) => (
                  <li key={step} className="flex gap-3">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-forest-700 text-xs font-bold text-white">
                      {index + 1}
                    </span>
                    <p className="pt-0.5 text-sm leading-relaxed text-ink-700">{step}</p>
                  </li>
                ))}
              </ol>
              <Button asChild className="mt-4" size="sm">
                <a href={scheme.officialSource.url} target="_blank" rel="noreferrer noopener">
                  {t('scheme.applyOn', { site: scheme.officialSource.label })} <ExternalLink />
                </a>
              </Button>
              <p className="mt-2 text-[11px] text-ink-400">{t('scheme.externalNote')}</p>
            </CardContent>
          </Card>
        </div>

        <aside className="space-y-5">
          <Card>
            <CardHeader>
              <CardTitle>{t('scheme.benefitAtGlance')}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div>
                <p className="text-xs text-ink-500">{t('scheme.benefit')}</p>
                <p className="font-medium text-ink-900">{text.benefit}</p>
              </div>
              <Separator />
              <div>
                <p className="text-xs text-ink-500">{t('scheme.amount')}</p>
                <p className="font-semibold text-forest-800">{scheme.benefitAmount}</p>
              </div>
              <Separator />
              <div>
                <p className="text-xs text-ink-500">{t('scheme.processingTime')}</p>
                <p className="font-medium text-ink-900">{scheme.processingTime}</p>
              </div>
              <Separator />
              <div>
                <p className="text-xs text-ink-500">{t('scheme.appliesIn')}</p>
                <p className="flex items-center gap-1.5 font-medium text-ink-900">
                  <MapPin className="h-3.5 w-3.5 text-emeraldteal-700" />
                  {scheme.category === 'central' ? t('scheme.allIndia') : scheme.state}
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {scheme.tags.map((tag) => (
                  <Badge key={tag} variant="outline">
                    {tag}
                  </Badge>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>{t('scheme.officialSource')}</CardTitle>
            </CardHeader>
            <CardContent>
              <a
                href={scheme.officialSource.url}
                target="_blank"
                rel="noreferrer noopener"
                className="flex items-center justify-between gap-2 rounded-xl border border-ink-900/10 p-3 text-sm font-medium text-forest-800 hover:bg-paper"
              >
                {scheme.officialSource.label}
                <ExternalLink className="h-4 w-4" />
              </a>
              <p className="mt-2 text-[11px] leading-relaxed text-ink-500">{t('scheme.verifyNote')}</p>
            </CardContent>
          </Card>

          <div className="rounded-2xl border border-ink-900/10 bg-white p-4">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-ink-900">
              <Info className="h-3.5 w-3.5 text-emeraldteal-700" /> {t('scheme.howAssessed')}
            </p>
            <p className="mt-1.5 text-xs leading-relaxed text-ink-500">{t('scheme.howAssessedBody')}</p>
          </div>
        </aside>
      </div>
    </div>
  )
}
