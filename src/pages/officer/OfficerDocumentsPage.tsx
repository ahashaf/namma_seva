import { useCallback, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { CheckCircle2, ExternalLink, FileCheck2, RefreshCw, XCircle } from 'lucide-react'
import { PageHeader } from '../../components/shared/PageHeader'
import { EmptyState } from '../../components/shared/EmptyState'
import { Button } from '../../components/ui/button'
import { Card, CardContent } from '../../components/ui/card'
import { Badge } from '../../components/ui/badge'
import { Input } from '../../components/ui/input'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../../components/ui/dialog'
import { Skeleton } from '../../components/ui/skeleton'
import { useAppStore } from '../../store/useAppStore'
import { useAsyncData } from '../../hooks/useAsyncData'
import {
  listDocumentsForReview,
  reviewCitizenDocument,
  type ReviewDocumentRow,
} from '../../services/applications.service'
import { getDocumentFileUrl } from '../../services/documents.service'
import { DOCUMENT_CATALOGUE } from '../../lib/documentRequirements'
import { SCHEMES } from '../../mocks/schemes'
import { formatDate } from '../../lib/utils'
import type { DocumentType } from '../../types'

export function OfficerDocumentsPage() {
  const { t } = useTranslation()
  const language = useAppStore((state) => state.language)
  const tamil = language === 'ta'
  const loader = useCallback(() => listDocumentsForReview(), [])
  const { data, loading, error, reload } = useAsyncData(loader, [loader])
  const [rejecting, setRejecting] = useState<ReviewDocumentRow | null>(null)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState<string | null>(null)

  const rows = data ?? []

  const decide = async (row: ReviewDocumentRow, status: 'verified' | 'rejected', reason?: string) => {
    if (!row.id) return
    setBusy(row.id)
    try {
      await reviewCitizenDocument(row.id, { status, note: reason })
      toast.success(status === 'verified' ? t('officerDocuments.verifiedToast') : t('officerDocuments.rejectedToast'))
      setRejecting(null)
      setNote('')
      reload()
    } catch (reviewError) {
      toast.error(t('officerDocuments.actionFailed'), {
        description: reviewError instanceof Error ? reviewError.message : t('documents.tryAgain'),
      })
    } finally {
      setBusy(null)
    }
  }

  const openFile = async (row: ReviewDocumentRow) => {
    if (!row.id) return
    try {
      const url = await getDocumentFileUrl(row.id)
      window.open(url, '_blank', 'noopener,noreferrer')
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
    } catch (openError) {
      toast.error(t('officerDocuments.viewFailed'), {
        description: openError instanceof Error ? openError.message : t('documents.tryAgain'),
      })
    }
  }

  const label = (type: DocumentType) => {
    const entry = DOCUMENT_CATALOGUE[type]
    if (!entry) return type
    return tamil ? entry.labelTa : entry.label
  }

  const schemeLabel = (schemeId?: string) => {
    if (!schemeId) return t('officerDocuments.noScheme')
    const scheme = SCHEMES.find((item) => item.id === schemeId)
    if (!scheme) return schemeId
    return tamil && scheme.nameTa ? scheme.nameTa : scheme.name
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow={t('officerDocuments.eyebrow')}
        title={t('officerDocuments.title')}
        description={t('officerDocuments.description')}
        actions={
          <Button size="sm" variant="outline" onClick={reload}>
            <RefreshCw /> {t('officerDocuments.refresh')}
          </Button>
        }
      />

      {error ? (
        <Card>
          <CardContent className="p-6 text-sm text-ink-600">
            <p className="font-medium text-ink-900">{t('officerDocuments.loadFailed')}</p>
            <p className="mt-1 text-xs text-ink-500">{error}</p>
          </CardContent>
        </Card>
      ) : loading ? (
        <div className="space-y-2">
          <Skeleton className="h-20" />
          <Skeleton className="h-20" />
        </div>
      ) : rows.length === 0 ? (
        <EmptyState
          icon={FileCheck2}
          title={t('officerDocuments.empty')}
          description={t('officerDocuments.emptyBody')}
        />
      ) : (
        <ul className="space-y-2">
          {rows.map((row) => (
            <li
              key={row.id}
              className="rounded-2xl border border-ink-900/10 bg-white p-4 shadow-soft"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-ink-900">
                    {row.fileName || label(row.type)}
                  </p>
                  <p className="text-xs text-ink-500">
                    {label(row.type)} · {row.citizenName}
                  </p>
                  <p className="text-[11px] text-ink-400">
                    {schemeLabel(row.schemeId)}
                    {row.uploadedAt ? ` · ${formatDate(row.uploadedAt)}` : ''}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="outline">
                    {row.reviewStatus === 'pending_review'
                      ? t('status.underReview')
                      : row.reviewStatus === 'verified'
                        ? t('status.verified')
                        : t('status.rejected')}
                  </Badge>
                  <Button size="sm" variant="outline" onClick={() => void openFile(row)}>
                    <ExternalLink /> {t('officerDocuments.open')}
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => void decide(row, 'verified')}
                    disabled={busy === row.id}
                  >
                    <CheckCircle2 /> {t('officerDocuments.approve')}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setRejecting(row)
                      setNote('')
                    }}
                    disabled={busy === row.id}
                  >
                    <XCircle /> {t('officerDocuments.reject')}
                  </Button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      <Dialog open={Boolean(rejecting)} onOpenChange={(open) => !open && setRejecting(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('officerDocuments.rejectTitle')}</DialogTitle>
            <DialogDescription>{t('officerDocuments.rejectHint')}</DialogDescription>
          </DialogHeader>
          <div className="mt-4">
            <label htmlFor="reject-note" className="block text-xs font-medium text-ink-700">
              {t('officerDocuments.reason')}
            </label>
            <Input
              id="reject-note"
              value={note}
              maxLength={240}
              onChange={(event) => setNote(event.target.value)}
              className="mt-1.5"
              placeholder={t('officerDocuments.reasonPlaceholder')}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRejecting(null)}>
              {t('common.cancel')}
            </Button>
            <Button
              onClick={() => rejecting && void decide(rejecting, 'rejected', note.trim())}
              disabled={!note.trim() || Boolean(busy)}
            >
              {t('officerDocuments.reject')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
