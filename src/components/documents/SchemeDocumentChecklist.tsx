import { useCallback, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  CheckCircle2,
  Clock3,
  FileCheck2,
  FileText,
  RefreshCw,
  ShieldAlert,
  Upload,
  XCircle,
} from 'lucide-react'
import { Badge } from '../ui/badge'
import { Button } from '../ui/button'
import { Progress } from '../ui/progress'
import { Skeleton } from '../ui/skeleton'
import { useAppStore } from '../../store/useAppStore'
import { useAsyncData } from '../../hooks/useAsyncData'
import { IS_LIVE_API } from '../../lib/api-config'
import { localApplication } from '../../lib/documentRequirements'
import {
  fetchApplicationChecklist,
  submitSchemeApplication,
  uploadSchemeDocument,
} from '../../services/applications.service'
import { getDocumentFileUrl } from '../../services/documents.service'
import { cn } from '../../lib/utils'
import type { ApplicationDocumentState, DocumentType, Scheme } from '../../types'

const MAX_BYTES = 5 * 1024 * 1024
const ALLOWED = ['application/pdf', 'image/jpeg', 'image/png']

const STATE_STYLE: Record<ApplicationDocumentState, { labelKey: string; variant: 'success' | 'warning' | 'danger' | 'outline' }> = {
  missing: { labelKey: 'application.status.missing', variant: 'warning' },
  under_review: { labelKey: 'application.status.underReview', variant: 'outline' },
  verified: { labelKey: 'application.status.verified', variant: 'success' },
  rejected: { labelKey: 'application.status.rejected', variant: 'danger' },
}

/**
 * Scheme-wise document checklist with real uploads.
 *
 * Live mode reads the checklist and saves files through `/api/applications`.
 * Local demo mode builds the checklist from the browser wallet, so the section
 * still works without a server and never pretends a file reached MongoDB.
 */
export function SchemeDocumentChecklist({
  scheme,
  compact = false,
  className,
}: {
  scheme: Scheme
  compact?: boolean
  className?: string
}) {
  const { t, i18n } = useTranslation()
  const language = useAppStore((state) => state.language)
  const documents = useAppStore((state) => state.documents)
  const uploadCitizenDocument = useAppStore((state) => state.uploadCitizenDocument)
  const refreshDocuments = useAppStore((state) => state.refreshDocuments)
  const [busyType, setBusyType] = useState<DocumentType | null>(null)
  const [progress, setProgress] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const inputs = useRef<Record<string, HTMLInputElement | null>>({})
  const tamil = language === 'ta' || i18n.language === 'ta'

  const loader = useCallback(async () => {
    if (IS_LIVE_API) {
      try {
        const application = await fetchApplicationChecklist(scheme.id)
        if (application) return application
      } catch {
        // Fall through to the local checklist so the section still renders.
      }
    }
    return localApplication(scheme, documents)
  }, [scheme, documents])

  const { data, loading, reload } = useAsyncData(loader, [loader])
  const application = data ?? localApplication(scheme, documents)

  const mandatory = useMemo(
    () => application.requirements.filter((item) => item.mandatory),
    [application.requirements],
  )
  const uploadedCount = mandatory.filter(
    (item) => item.state === 'under_review' || item.state === 'verified',
  ).length
  const percent = mandatory.length ? Math.round((uploadedCount / mandatory.length) * 100) : 100

  const readinessKey =
    application.readiness === 'verified'
      ? 'readinessVerified'
      : application.readiness === 'completed'
        ? 'readinessCompleted'
        : 'readinessPending'
  const readinessLabel = t(`application.${readinessKey}`)

  const upload = async (type: DocumentType, file: File | null) => {
    if (!file) return
    setError(null)
    if (!ALLOWED.includes(file.type)) {
      setError(t('application.errorType'))
      return
    }
    if (file.size > MAX_BYTES) {
      setError(t('application.errorSize'))
      return
    }
    setBusyType(type)
    setProgress(0)
    try {
      if (IS_LIVE_API) {
        await uploadSchemeDocument({ schemeId: scheme.id, type, file, onProgress: setProgress })
        await refreshDocuments()
      } else {
        // No server: keep the file in the browser wallet only.
        await uploadCitizenDocument(type, file, undefined, setProgress, scheme.id)
      }
      setSubmitted(false)
      reload()
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : t('application.errorUpload'))
    } finally {
      setBusyType(null)
      setProgress(0)
      if (inputs.current[type]) inputs.current[type]!.value = ''
    }
  }

  const submit = async () => {
    if (!application.canSubmit || submitting) return
    setSubmitting(true)
    setError(null)
    try {
      if (IS_LIVE_API) await submitSchemeApplication(scheme.id)
      setSubmitted(true)
      reload()
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : t('application.errorSubmit'))
    } finally {
      setSubmitting(false)
    }
  }

  const openFile = async (id: string) => {
    try {
      const url = await getDocumentFileUrl(id)
      window.open(url, '_blank', 'noopener,noreferrer')
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
    } catch (openError) {
      setError(openError instanceof Error ? openError.message : t('application.errorOpen'))
    }
  }

  return (
    <div className={cn('space-y-3', className)}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-ink-900">{t('application.requiredDocuments')}</h2>
          <p className="text-[11px] text-ink-500">{t('application.subtitle')}</p>
        </div>
        <Badge
          variant={
            application.readiness === 'verified'
              ? 'success'
              : application.readiness === 'completed'
                ? 'default'
                : 'warning'
          }
        >
          {t('application.readiness')}
        </Badge>
      </div>

      <div>
        <div className="flex items-center justify-between text-[11px] text-ink-500">
          <span>
            {uploadedCount} / {mandatory.length} {t('application.uploadedOf')}
          </span>
          <span className="font-semibold text-forest-800">{percent}%</span>
        </div>
        <Progress value={percent} className="mt-1.5" />
        <p className="mt-1.5 text-[11px] text-ink-500">{readinessLabel}</p>
      </div>

      {loading && !data ? (
        <div className="space-y-2">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
        </div>
      ) : (
        <ul className="space-y-2">
          {application.requirements.map((item) => {
            const style = STATE_STYLE[item.state]
            const busy = busyType === item.type
            return (
              <li
                key={item.type}
                className={cn(
                  'rounded-xl border bg-white p-3',
                  item.state === 'missing' || item.state === 'rejected'
                    ? 'border-amber-200'
                    : 'border-ink-900/10',
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-1.5 text-sm font-semibold text-ink-900">
                      <FileText className="h-3.5 w-3.5 shrink-0 text-ink-400" />
                      {tamil && item.labelTa ? item.labelTa : item.label}
                      <span className="text-[10px] font-medium uppercase tracking-wide text-ink-400">
                        {item.mandatory ? t('application.mandatory') : t('application.optional')}
                      </span>
                    </p>
                    <p className="mt-0.5 text-[11px] leading-relaxed text-ink-500">
                      {tamil && item.descriptionTa ? item.descriptionTa : item.description}
                    </p>
                    {!compact ? (
                      <p className="mt-0.5 text-[11px] leading-relaxed text-ink-400">
                        {tamil && item.instructionsTa ? item.instructionsTa : item.instructions}
                      </p>
                    ) : null}
                  </div>
                  <Badge variant={style.variant}>{t(style.labelKey)}</Badge>
                </div>

                {item.document?.fileName ? (
                  <button
                    type="button"
                    onClick={() => item.document?.id && void openFile(item.document.id)}
                    className="mt-2 flex max-w-full items-center gap-1.5 truncate text-[11px] font-medium text-forest-800 hover:underline"
                  >
                    <FileCheck2 className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{item.document.fileName}</span>
                  </button>
                ) : null}
                {item.state === 'rejected' && item.document?.note ? (
                  <p className="mt-1 flex items-start gap-1.5 rounded-lg bg-red-50 px-2 py-1.5 text-[11px] text-red-800">
                    <ShieldAlert className="mt-0.5 h-3 w-3 shrink-0" />
                    {item.document.note}
                  </p>
                ) : null}

                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <input
                    ref={(node) => {
                      inputs.current[item.type] = node
                    }}
                    type="file"
                    accept="application/pdf,image/jpeg,image/png"
                    className="sr-only"
                    id={`upload-${scheme.id}-${item.type}`}
                    disabled={busy || application.status !== 'draft'}
                    onChange={(event) => void upload(item.type, event.target.files?.[0] ?? null)}
                  />
                  <Button
                    asChild
                    size="sm"
                    variant={item.state === 'missing' ? 'secondary' : 'outline'}
                    disabled={busy || application.status !== 'draft'}
                  >
                    <label htmlFor={`upload-${scheme.id}-${item.type}`} className="cursor-pointer">
                      {busy ? <RefreshCw className="animate-spin" /> : <Upload />}
                      {busy
                        ? `${t('application.uploading')} ${progress}%`
                        : item.document
                          ? t('application.replace')
                          : t('application.upload')}
                    </label>
                  </Button>
                  {item.mandatory ? (
                    <span className="text-[10px] text-ink-400">{t('application.mandatoryHint')}</span>
                  ) : (
                    <span className="text-[10px] text-ink-400">{t('application.optionalHint')}</span>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      )}

      {error ? (
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
          {error}
        </p>
      ) : null}

      <div className="rounded-xl border border-ink-900/10 bg-paper p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-semibold text-ink-800">
              {submitted || application.status !== 'draft'
                ? t('application.submitted')
                : t('application.submitTitle')}
            </p>
            <p className="mt-0.5 text-[11px] text-ink-500">
              {application.canSubmit ? t('application.submitReady') : t('application.submitBlocked')}
            </p>
            {application.pending.length ? (
              <p className="mt-1 flex items-center gap-1 text-[11px] text-amber-800">
                <Clock3 className="h-3 w-3" />
                {t('application.pendingList')}:{' '}
                {application.pending
                  .map((type) => {
                    const row = application.requirements.find((item) => item.type === type)
                    return row ? (tamil && row.labelTa ? row.labelTa : row.label) : type
                  })
                  .join(', ')}
              </p>
            ) : null}
          </div>
          <Button
            size="sm"
            onClick={() => void submit()}
            disabled={
              !application.canSubmit || submitting || submitted || application.status !== 'draft'
            }
          >
            {submitting ? (
              <RefreshCw className="animate-spin" />
            ) : application.status !== 'draft' || submitted ? (
              <CheckCircle2 />
            ) : application.canSubmit ? (
              <CheckCircle2 />
            ) : (
              <XCircle />
            )}
            {submitting
              ? t('application.submitting')
              : application.status !== 'draft' || submitted
                ? t('application.submittedShort')
                : t('application.submit')}
          </Button>
        </div>
        {application.readiness === 'verified' ? (
          <p className="mt-2 flex items-center gap-1.5 text-[11px] font-medium text-green-800">
            <CheckCircle2 className="h-3.5 w-3.5" /> {t('application.verifiedNote')}
          </p>
        ) : null}
      </div>
    </div>
  )
}
