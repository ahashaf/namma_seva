import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { toast } from 'sonner'
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  CheckCircle2,
  ClipboardList,
  ExternalLink,
  FileCheck2,
  Info,
  ListChecks,
  Loader2,
  MapPin,
  ShieldAlert,
  XCircle,
} from 'lucide-react'
import { PageHeader } from '../components/shared/PageHeader'
import { DemoBadge, DemoNotice } from '../components/shared/DemoBadge'
import { EligibilityBadge } from '../components/shared/StatusBadge'
import { ErrorState } from '../components/shared/ErrorState'
import { Button } from '../components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card'
import { Badge } from '../components/ui/badge'
import { Progress } from '../components/ui/progress'
import { Separator } from '../components/ui/separator'
import { Skeleton } from '../components/ui/skeleton'
import { useAppStore } from '../store/useAppStore'
import { getScheme } from '../services/schemes.service'
import { assessScheme, readinessFor } from '../lib/eligibility'
import { DOCUMENT_META_MAP } from '../mocks/documents'
import { formatDate, uid } from '../lib/utils'
import type { Scheme } from '../types'

export function SchemeDetailPage() {
  const { schemeId = '' } = useParams()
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

  useEffect(() => {
    let active = true
    setLoading(true)
    setError(null)
    setScheme(null)
    getScheme(schemeId)
      .then((result) => {
        if (!active) return
        if (!result) setError('This demo scheme does not exist. It may have been removed from the catalogue.')
        else setScheme(result)
      })
      .catch(() => {
        if (active) setError('The demo scheme could not be loaded.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [schemeId])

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
            <ArrowLeft /> Back to schemes
          </Link>
        </Button>
        <ErrorState
          title="Scheme not available"
          description={error ?? 'This scheme is not in the demo catalogue.'}
        />
      </div>
    )
  }

  const saved = savedSchemeIds.includes(scheme.id)
  const metCount = result.met.length
  const totalCriteria = scheme.rules.length
  const criteriaProgress = Math.round((metCount / totalCriteria) * 100)

  const recheck = () => {
    setChecking(true)
    window.setTimeout(() => {
      setChecking(false)
      setCheckedAt(new Date().toISOString())
      toast.success('Preliminary check refreshed', {
        description: 'The result uses your current demo profile and document wallet.',
      })
    }, 800)
  }

  const trackPreparation = () => {
    addAction({
      id: uid('act'),
      title: `Prepare documents for ${scheme.name}`,
      description: readiness.nextSteps[0],
      category: 'scheme',
      priority: result.status === 'eligible' ? 'medium' : 'low',
      status: 'pending',
      dueDate: new Date(Date.now() + 7 * 86400_000).toISOString(),
      to: '/app/documents',
      createdAt: new Date().toISOString(),
    })
    toast.success('Added to My Actions', {
      description: 'A preparation task now appears in your action centre.',
    })
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button asChild variant="ghost" size="sm">
          <Link to="/app/schemes">
            <ArrowLeft /> All schemes
          </Link>
        </Button>
        <div className="flex items-center gap-2">
          <Button
            variant={saved ? 'secondary' : 'outline'}
            size="sm"
            onClick={() => {
              toggleSavedScheme(scheme.id)
              toast.success(saved ? 'Removed from saved schemes' : 'Scheme saved')
            }}
          >
            {saved ? <BookmarkCheck /> : <Bookmark />} {saved ? 'Saved' : 'Save scheme'}
          </Button>
          <Button asChild variant="outline" size="sm">
            <a href={scheme.officialSource.url} target="_blank" rel="noreferrer noopener">
              Official source <ExternalLink />
            </a>
          </Button>
        </div>
      </div>

      <PageHeader
        eyebrow={`${scheme.category === 'central' ? 'Central government' : `${scheme.state} state`} · ${scheme.domain}`}
        title={scheme.name}
        description={scheme.summary}
        actions={<DemoBadge label="Demo scheme" />}
      />
      <p className="tamil-text -mt-2 text-sm text-ink-500">{scheme.nameTa}</p>

      <div className="grid gap-5 lg:grid-cols-[1.55fr_0.85fr]">
        <div className="space-y-5">
          <Card>
            <CardHeader className="pb-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle>Preliminary eligibility assessment</CardTitle>
                <EligibilityBadge status={result.status} />
              </div>
            </CardHeader>
            <CardContent>
              <p className="text-sm leading-relaxed text-ink-700">{result.explanation}</p>

              <div className="mt-4 rounded-xl bg-paper p-3.5">
                <div className="flex items-center justify-between text-xs font-medium text-ink-600">
                  <span>Criteria met</span>
                  <span>
                    {metCount} of {totalCriteria}
                  </span>
                </div>
                <Progress value={criteriaProgress} className="mt-2" />
              </div>

              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <div>
                  <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-green-800">
                    <CheckCircle2 className="h-3.5 w-3.5" /> What fits
                  </h3>
                  <ul className="mt-2 space-y-1.5">
                    {result.met.length ? (
                      result.met.map((item) => (
                        <li key={item} className="flex items-start gap-1.5 text-xs text-ink-600">
                          <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-green-600" />
                          {item}
                        </li>
                      ))
                    ) : (
                      <li className="text-xs text-ink-500">No criteria met yet in the demo profile.</li>
                    )}
                  </ul>
                </div>
                <div>
                  <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-red-800">
                    <XCircle className="h-3.5 w-3.5" /> What does not fit
                  </h3>
                  <ul className="mt-2 space-y-1.5">
                    {result.unmet.length ? (
                      result.unmet.map((item) => (
                        <li key={item} className="flex items-start gap-1.5 text-xs text-ink-600">
                          <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-red-500" />
                          {item}
                        </li>
                      ))
                    ) : (
                      <li className="text-xs text-ink-500">No failed criteria in the demo profile.</li>
                    )}
                  </ul>
                </div>
              </div>

              {result.missingInfo.length ? (
                <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3.5">
                  <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-amber-900">
                    <AlertCircle className="h-3.5 w-3.5" /> Information missing
                  </h3>
                  <ul className="mt-2 space-y-1.5">
                    {result.missingInfo.map((item) => (
                      <li key={item} className="text-xs text-amber-900">
                        {item}
                      </li>
                    ))}
                  </ul>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    <Button asChild size="sm" variant="outline">
                      <Link to="/app/profile">Add information</Link>
                    </Button>
                    <Button asChild size="sm" variant="outline">
                      <Link to="/app/documents">Add documents</Link>
                    </Button>
                  </div>
                </div>
              ) : null}

              <div className="mt-4 flex flex-wrap items-center gap-2">
                <Button size="sm" onClick={recheck} disabled={checking}>
                  {checking ? <Loader2 className="animate-spin" /> : <ListChecks />}
                  {checking ? 'Checking…' : 'Check eligibility again'}
                </Button>
                <Button size="sm" variant="outline" onClick={trackPreparation}>
                  <ClipboardList /> Track preparation
                </Button>
                <span className="text-[11px] text-ink-400">
                  {checkedAt ? `Checked ${formatDate(checkedAt)}` : `Demo check · ${formatDate(result.checkedAt)}`}
                </span>
              </div>

              {result.status === 'eligible' ? (
                <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-[11px] leading-relaxed text-amber-900">
                  <ShieldAlert className="mr-1 inline h-3 w-3" />
                  This is a preliminary indication from a synthetic rule set. It is not an official
                  approval and does not guarantee a benefit.
                </p>
              ) : null}
            </CardContent>
          </Card>

          <Card id="documents">
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle>Required document checklist</CardTitle>
                <Badge variant="muted">
                  {readiness.available.length}/{scheme.requiredDocuments.length} ready
                </Badge>
              </div>
            </CardHeader>
            <CardContent>
              <Progress value={readiness.progress} />
              <ul className="mt-4 space-y-2">
                {scheme.requiredDocuments.map((docType) => {
                  const record = documents.find((doc) => doc.type === docType)
                  const ready = record?.status === 'verified' || record?.status === 'available'
                  const expired = record?.status === 'expired'
                  return (
                    <li
                      key={docType}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-ink-900/10 px-3 py-2.5"
                    >
                      <div className="flex items-center gap-2.5">
                        {ready ? (
                          <CheckCircle2 className="h-4 w-4 text-green-700" />
                        ) : expired ? (
                          <AlertCircle className="h-4 w-4 text-red-600" />
                        ) : (
                          <FileCheck2 className="h-4 w-4 text-amber-600" />
                        )}
                        <div>
                          <p className="text-sm font-medium text-ink-900">{DOCUMENT_META_MAP[docType].label}</p>
                          <p className="text-[11px] text-ink-500">
                            {ready
                              ? `Available · ${record?.maskedReference}`
                              : expired
                                ? 'Expired · renew before applying'
                                : 'Not added to your demo wallet'}
                          </p>
                        </div>
                      </div>
                      <Badge variant={ready ? 'success' : expired ? 'danger' : 'warning'}>
                        {ready ? 'Ready' : expired ? 'Expired' : 'Missing'}
                      </Badge>
                    </li>
                  )
                })}
              </ul>
              <div className="mt-3 rounded-xl bg-paper p-3">
                <p className="text-xs font-semibold text-ink-700">Recommended next steps</p>
                <ul className="mt-1.5 space-y-1">
                  {readiness.nextSteps.map((step) => (
                    <li key={step} className="flex items-start gap-1.5 text-xs text-ink-600">
                      <ArrowRight className="mt-0.5 h-3 w-3 shrink-0 text-emeraldteal-700" />
                      {step}
                    </li>
                  ))}
                </ul>
                <Button asChild size="sm" variant="outline" className="mt-3">
                  <Link to="/app/documents">Open Document Hub</Link>
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>How to apply</CardTitle>
            </CardHeader>
            <CardContent>
              <ol className="space-y-3">
                {scheme.applicationSteps.map((step, index) => (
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
                  Apply on {scheme.officialSource.label} <ExternalLink />
                </a>
              </Button>
              <p className="mt-2 text-[11px] text-ink-400">
                Opens an external official site. Namma Seva does not submit applications.
              </p>
            </CardContent>
          </Card>
        </div>

        <aside className="space-y-5">
          <Card>
            <CardHeader>
              <CardTitle>Benefit at a glance</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div>
                <p className="text-xs text-ink-500">Benefit</p>
                <p className="font-medium text-ink-900">{scheme.benefit}</p>
              </div>
              <Separator />
              <div>
                <p className="text-xs text-ink-500">Demo amount</p>
                <p className="font-semibold text-forest-800">{scheme.benefitAmount}</p>
              </div>
              <Separator />
              <div>
                <p className="text-xs text-ink-500">Typical processing time</p>
                <p className="font-medium text-ink-900">{scheme.processingTime}</p>
              </div>
              <Separator />
              <div>
                <p className="text-xs text-ink-500">Applies in</p>
                <p className="flex items-center gap-1.5 font-medium text-ink-900">
                  <MapPin className="h-3.5 w-3.5 text-emeraldteal-700" />
                  {scheme.category === 'central' ? 'All India (demo)' : `${scheme.state} (demo)`}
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
              <CardTitle>Official source</CardTitle>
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
              <p className="mt-2 text-[11px] leading-relaxed text-ink-500">
                Verify current rules, deadlines and documents on the official portal. The demo rule
                set is simplified.
              </p>
            </CardContent>
          </Card>

          <div className="rounded-2xl border border-ink-900/10 bg-white p-4">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-ink-900">
              <Info className="h-3.5 w-3.5 text-emeraldteal-700" /> How this demo decides
            </p>
            <p className="mt-1.5 text-xs leading-relaxed text-ink-500">
              Rules read your demo age, income range, occupation, household size, state, circumstances
              and document types. They do not access any government database.
            </p>
          </div>

          <DemoNotice />
        </aside>
      </div>
    </div>
  )
}
