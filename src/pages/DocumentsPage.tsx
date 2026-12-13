import { useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import {
  FileText,
  FolderOpen,
  Info,
  Lock,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Upload,
  ShieldCheck,
  Wallet,
} from 'lucide-react'
import { PageHeader } from '../components/shared/PageHeader'
import { DocumentStatusBadge } from '../components/shared/StatusBadge'
import { EmptyState } from '../components/shared/EmptyState'
import { SchemeDocumentChecklist } from '../components/documents/SchemeDocumentChecklist'
import { Button } from '../components/ui/button'
import { Card, CardContent } from '../components/ui/card'
import { Badge } from '../components/ui/badge'
import { Progress } from '../components/ui/progress'
import { Select } from '../components/ui/select'
import { Input } from '../components/ui/input'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../components/ui/dialog'
import { Separator } from '../components/ui/separator'
import { useAppStore } from '../store/useAppStore'
import { getDocumentFileUrl } from '../services/documents.service'
import { DOCUMENT_META, DOCUMENT_META_MAP } from '../mocks/documents'
import { SCHEMES } from '../mocks/schemes'
import { cn, formatDate } from '../lib/utils'
import type { DocumentRecord, DocumentStatus, DocumentType } from '../types'

export function DocumentsPage() {
  const { t } = useTranslation()
  const language = useAppStore((state) => state.language)
  const documents = useAppStore((state) => state.documents)
  const uploadCitizenDocument = useAppStore((state) => state.uploadCitizenDocument)
  const deleteCitizenDocument = useAppStore((state) => state.deleteCitizenDocument)
  const [filter, setFilter] = useState<'all' | DocumentStatus>('all')
  const [query, setQuery] = useState('')
  const [schemeId, setSchemeId] = useState(SCHEMES[0]?.id ?? 'pm-ujjwala')
  const [selected, setSelected] = useState<DocumentRecord | null>(null)
  const [uploadType, setUploadType] = useState<DocumentType | null>(null)
  const [uploadFile, setUploadFile] = useState<File | null>(null)
  const [aadhaarLast4, setAadhaarLast4] = useState('')
  const [progress, setProgress] = useState(0)
  const [uploading, setUploading] = useState(false)
  const [uploadError, setUploadError] = useState<string | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const tamil = language === 'ta'
  const scheme = SCHEMES.find((item) => item.id === schemeId) ?? SCHEMES[0]
  const schemeLabel = (item: { name: string; nameTa: string }) =>
    tamil && item.nameTa ? item.nameTa : item.name

  const recordsFor = (type: DocumentType) => documents.find((doc) => doc.type === type)

  const filteredDocs = DOCUMENT_META.filter((meta) => {
    const record = recordsFor(meta.type)
    const value = query.trim().toLowerCase()
    const label = tamil ? meta.labelTa : meta.label
    const matchesQuery = !value || label.toLowerCase().includes(value) || meta.label.toLowerCase().includes(value)
    const matchesFilter = filter === 'all' || record?.status === filter
    return matchesQuery && matchesFilter
  })

  const counts = {
    verified: documents.filter((doc) => doc.status === 'verified').length,
    available: documents.filter((doc) => doc.status === 'available').length,
    missing: documents.filter((doc) => doc.status === 'missing').length,
    expired: documents.filter((doc) => doc.status === 'expired').length,
  }

  const openUpload = (type: DocumentType) => {
    setUploadType(type)
    setUploadFile(null)
    setAadhaarLast4('')
    setProgress(0)
    setUploadError(null)
  }

  const closeUpload = () => {
    if (uploading) return
    setUploadType(null)
    setUploadFile(null)
    setUploadError(null)
    setProgress(0)
    if (previewUrl) URL.revokeObjectURL(previewUrl)
    setPreviewUrl(null)
  }

  const chooseFile = (file: File | null) => {
    setUploadError(null)
    setProgress(0)
    if (previewUrl) URL.revokeObjectURL(previewUrl)
    setPreviewUrl(null)
    if (!file) {
      setUploadFile(null)
      return
    }
    const allowed = ['application/pdf', 'image/jpeg', 'image/png']
    if (!allowed.includes(file.type)) {
      setUploadError(t('application.errorType'))
      setUploadFile(null)
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      setUploadError(t('application.errorSize'))
      setUploadFile(null)
      return
    }
    setUploadFile(file)
    if (file.type.startsWith('image/')) setPreviewUrl(URL.createObjectURL(file))
  }

  const submitUpload = async () => {
    if (!uploadType || !uploadFile || uploading) return
    if (uploadType === 'aadhaar' && aadhaarLast4 && !/^\d{4}$/.test(aadhaarLast4)) {
      setUploadError(t('documents.aadhaarInvalid'))
      return
    }
    setUploading(true)
    setUploadError(null)
    try {
      await uploadCitizenDocument(uploadType, uploadFile, aadhaarLast4 || undefined, setProgress)
      toast.success(t('documents.uploadedToast', { name: tamil ? DOCUMENT_META_MAP[uploadType].labelTa : DOCUMENT_META_MAP[uploadType].label }), {
        description: t('documents.uploadedToastBody'),
      })
      setSelected(null)
      closeUpload()
    } catch (error) {
      setUploadError(error instanceof Error ? error.message : t('documents.uploadFailed'))
    } finally {
      setUploading(false)
    }
  }

  const viewFile = async (id: string) => {
    try {
      const url = await getDocumentFileUrl(id)
      window.open(url, '_blank', 'noopener,noreferrer')
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
    } catch (error) {
      toast.error(t('documents.openFailed'), {
        description: error instanceof Error ? error.message : t('documents.tryAgain'),
      })
    }
  }

  const removeRecord = async (record: DocumentRecord) => {
    if (!record.id) return
    try {
      await deleteCitizenDocument(record.id)
      setSelected(null)
      toast.success(t('documents.deletedToast'))
    } catch (error) {
      toast.error(t('documents.deleteFailed'), {
        description: error instanceof Error ? error.message : t('documents.tryAgain'),
      })
    }
  }

  const schemesUsing = (type: DocumentType) => SCHEMES.filter((item) => item.requiredDocuments.includes(type))
  const docLabel = (type: DocumentType) => {
    const meta = DOCUMENT_META_MAP[type]
    if (!meta) return type
    return tamil ? meta.labelTa : meta.label
  }

  const filters = useMemo(
    () =>
      [
        { key: 'all', label: t('documents.all') },
        { key: 'verified', label: t('documents.verified') },
        { key: 'available', label: t('documents.available') },
        { key: 'missing', label: t('documents.notAdded') },
        { key: 'expired', label: t('documents.expired') },
      ] as const,
    [t],
  )

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow={t('documents.eyebrow')}
        title={t('documents.title')}
        description={t('documents.description')}
        actions={
          <Button asChild variant="outline" size="sm">
            <Link to="/app/schemes">
              <Search /> {t('documents.checkSchemes')}
            </Link>
          </Button>
        }
      />

      <div className="grid gap-3 sm:grid-cols-4">
        {[
          { label: t('documents.verified'), value: counts.verified, tone: 'text-green-800 bg-green-50' },
          { label: t('documents.available'), value: counts.available, tone: 'text-forest-800 bg-forest-50' },
          { label: t('documents.notAdded'), value: counts.missing, tone: 'text-amber-900 bg-amber-50' },
          { label: t('documents.expired'), value: counts.expired, tone: 'text-red-800 bg-red-50' },
        ].map((item) => (
          <div key={item.label} className={cn('rounded-2xl p-4', item.tone)}>
            <p className="text-2xl font-bold">{item.value}</p>
            <p className="text-xs font-medium">{item.label}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-[1.5fr_0.9fr]">
        <div className="space-y-4">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap gap-1.5">
              {filters.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setFilter(item.key)}
                  aria-pressed={filter === item.key}
                  className={cn(
                    'min-h-9 rounded-full border px-3 text-xs font-semibold transition',
                    filter === item.key
                      ? 'border-forest-700 bg-forest-700 text-white'
                      : 'border-ink-900/15 bg-white text-ink-600 hover:bg-paper',
                  )}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <div className="relative sm:w-56">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-400" />
              <Input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={t('documents.findDocument')}
                className="h-9 pl-8 text-xs"
                aria-label={t('documents.searchLabel')}
              />
            </div>
          </div>

          {filteredDocs.length === 0 ? (
            <EmptyState
              icon={FolderOpen}
              title={t('documents.noDocumentsTitle')}
              description={t('documents.noDocumentsBody')}
              action={
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setFilter('all')
                    setQuery('')
                  }}
                >
                  {t('documents.clearFilters')}
                </Button>
              }
            />
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {filteredDocs.map((meta) => {
                const record = recordsFor(meta.type)
                const status = record?.status ?? 'missing'
                const schemes = schemesUsing(meta.type)
                return (
                  <div
                    key={meta.type}
                    className={cn(
                      'flex flex-col rounded-2xl border bg-white p-4 shadow-soft transition hover:shadow-lift',
                      status === 'missing'
                        ? 'border-dashed border-amber-300'
                        : status === 'expired'
                          ? 'border-red-200'
                          : 'border-ink-900/10',
                    )}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span
                        className={cn(
                          'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl',
                          status === 'verified' || status === 'available'
                            ? 'bg-emeraldteal-50 text-emeraldteal-800'
                            : status === 'expired'
                              ? 'bg-red-50 text-red-700'
                              : 'bg-amber-50 text-amber-700',
                        )}
                      >
                        <FileText className="h-5 w-5" />
                      </span>
                      <DocumentStatusBadge status={status} />
                    </div>
                    <h2 className="mt-3 text-sm font-semibold text-ink-900">
                      {tamil ? meta.labelTa : meta.label}
                    </h2>
                    <p className="text-xs text-ink-500">{meta.description}</p>

                    <dl className="mt-3 space-y-1.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <dt className="text-ink-500">{t('documents.reference')}</dt>
                        <dd className="font-mono text-[11px] font-medium text-ink-800">
                          {record?.maskedReference ?? t('documents.notAdded')}
                        </dd>
                      </div>
                      {record?.expiresOn ? (
                        <div className="flex items-center justify-between gap-2">
                          <dt className="text-ink-500">{t('documents.validUntil')}</dt>
                          <dd className={cn('font-medium', status === 'expired' ? 'text-red-700' : 'text-ink-800')}>
                            {formatDate(record.expiresOn)}
                          </dd>
                        </div>
                      ) : null}
                      <div className="flex items-start justify-between gap-2">
                        <dt className="text-ink-500">{t('documents.usedBy')}</dt>
                        <dd className="text-right text-[11px] text-ink-700">
                          {schemes.length
                            ? t('documents.scheme', { count: schemes.length })
                            : t('documents.noSchemes')}
                        </dd>
                      </div>
                    </dl>

                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          setSelected(
                            record ?? {
                              type: meta.type,
                              status: 'missing',
                              maskedReference: t('documents.notAdded'),
                            },
                          )
                        }
                      >
                        {t('documents.viewDetails')}
                      </Button>
                      <Button size="sm" variant="secondary" onClick={() => openUpload(meta.type)}>
                        {status === 'missing' ? <Upload /> : <RefreshCw />}
                        {status === 'missing' ? t('documents.uploadShort') : t('documents.replaceShort')}
                      </Button>
                    </div>
                  </div>
                )
              })}
            </div>
          )}

          <div className="rounded-2xl border border-ink-900/10 bg-white p-4">
            <h2 className="text-sm font-semibold text-ink-900">{t('documents.supportingTitle')}</h2>
            <p className="mt-0.5 text-xs text-ink-500">{t('documents.supportingBody')}</p>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {DOCUMENT_META.filter((meta) => !meta.inHub).map((meta) => {
                const record = recordsFor(meta.type)
                return (
                  <div
                    key={meta.type}
                    className="flex items-center justify-between gap-2 rounded-xl border border-ink-900/10 px-3 py-2.5"
                  >
                    <div>
                      <p className="text-sm font-medium text-ink-900">{tamil ? meta.labelTa : meta.label}</p>
                      <p className="font-mono text-[11px] text-ink-500">
                        {record?.maskedReference ?? t('documents.notAdded')}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <DocumentStatusBadge status={record?.status ?? 'missing'} />
                      {record?.status === 'missing' || !record ? (
                        <Button
                          size="icon-sm"
                          variant="outline"
                          onClick={() => openUpload(meta.type)}
                          aria-label={`${t('documents.uploadShort')} ${tamil ? meta.labelTa : meta.label}`}
                        >
                          <Plus />
                        </Button>
                      ) : null}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </div>

        <aside className="space-y-4">
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-2">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-forest-50 text-forest-700">
                  <Wallet className="h-4 w-4" />
                </span>
                <div>
                  <h2 className="text-sm font-semibold text-ink-900">{t('documents.applicationTitle')}</h2>
                  <p className="text-[11px] text-ink-500">{t('application.selectSchemeHint')}</p>
                </div>
              </div>

              <label htmlFor="readiness-scheme" className="mt-4 block text-xs font-medium text-ink-700">
                {t('application.selectScheme')}
              </label>
              <Select
                id="readiness-scheme"
                className="mt-1.5"
                value={schemeId}
                onChange={(event) => setSchemeId(event.target.value)}
              >
                {SCHEMES.map((item) => (
                  <option key={item.id} value={item.id}>
                    {schemeLabel(item)}
                  </option>
                ))}
              </Select>

              {scheme ? (
                <SchemeDocumentChecklist scheme={scheme} className="mt-4" />
              ) : null}

              <Button asChild size="sm" variant="outline" className="mt-3 w-full">
                <Link to={`/app/schemes/${schemeId}`}>{t('common.viewDetails')}</Link>
              </Button>
            </CardContent>
          </Card>

          <div className="rounded-2xl border border-emeraldteal-200 bg-emeraldteal-50 p-4 text-emeraldteal-900">
            <p className="flex items-center gap-1.5 text-xs font-semibold">
              <Lock className="h-3.5 w-3.5" /> {t('documents.privacyTitle')}
            </p>
            <p className="mt-1 text-xs leading-relaxed">{t('documents.privacyBody')}</p>
          </div>
        </aside>
      </div>

      <Dialog open={Boolean(selected)} onOpenChange={(open) => !open && setSelected(null)}>
        <DialogContent>
          {selected ? (
            <>
              <DialogHeader>
                <DialogTitle>{docLabel(selected.type)}</DialogTitle>
                <DialogDescription>{DOCUMENT_META_MAP[selected.type]?.description}</DialogDescription>
              </DialogHeader>
              <div className="mt-4 space-y-3">
                <div className="flex items-center justify-between rounded-xl bg-paper p-3">
                  <span className="text-xs text-ink-500">{t('documents.statusLabel')}</span>
                  <DocumentStatusBadge status={selected.status} />
                </div>
                <div className="flex items-center justify-between rounded-xl bg-paper p-3">
                  <span className="text-xs text-ink-500">{t('documents.maskedReference')}</span>
                  <span className="font-mono text-xs font-medium text-ink-900">
                    {selected.maskedReference}
                  </span>
                </div>
                {selected.issuedOn ? (
                  <div className="flex items-center justify-between rounded-xl bg-paper p-3">
                    <span className="text-xs text-ink-500">{t('documents.issuedOn')}</span>
                    <span className="text-xs font-medium text-ink-900">{formatDate(selected.issuedOn)}</span>
                  </div>
                ) : null}
                {selected.expiresOn ? (
                  <div className="flex items-center justify-between rounded-xl bg-paper p-3">
                    <span className="text-xs text-ink-500">{t('documents.expiresOn')}</span>
                    <span className="text-xs font-medium text-ink-900">{formatDate(selected.expiresOn)}</span>
                  </div>
                ) : null}
                {selected.note ? <p className="text-xs leading-relaxed text-ink-500">{selected.note}</p> : null}
                {selected.reviewStatus ? (
                  <div className="flex items-center justify-between rounded-xl bg-paper p-3">
                    <span className="text-xs text-ink-500">{t('documents.review')}</span>
                    <span className="text-xs font-medium text-ink-900">
                      {selected.reviewStatus === 'pending_review'
                        ? t('documents.pendingReview')
                        : selected.reviewStatus === 'verified'
                          ? t('documents.verifiedByOfficer')
                          : t('documents.rejectedNewCopy')}
                    </span>
                  </div>
                ) : null}
                {selected.fileName ? (
                  <div className="flex items-center justify-between gap-2 rounded-xl bg-paper p-3">
                    <span className="text-xs text-ink-500">{t('documents.file')}</span>
                    <button
                      type="button"
                      onClick={() => selected.id && void viewFile(selected.id)}
                      className="max-w-[60%] truncate text-xs font-medium text-forest-800 hover:underline"
                    >
                      {selected.fileName}
                    </button>
                  </div>
                ) : null}
                <Separator />
                <div>
                  <p className="text-xs font-semibold text-ink-900">{t('documents.requiredBy')}</p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {schemesUsing(selected.type).length ? (
                      schemesUsing(selected.type).map((item) => (
                        <Badge key={item.id} variant="outline">
                          {schemeLabel(item)}
                        </Badge>
                      ))
                    ) : (
                      <p className="text-xs text-ink-500">{t('documents.noSchemeRequires')}</p>
                    )}
                  </div>
                </div>
                <div className="flex items-start gap-2 rounded-xl border border-ink-900/10 bg-paper p-3">
                  <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ink-500" />
                  <p className="text-[11px] leading-relaxed text-ink-500">{t('documents.maskedNote')}</p>
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setSelected(null)}>
                  {t('common.close')}
                </Button>
                {selected.id ? (
                  <Button variant="outline" onClick={() => void removeRecord(selected)}>
                    <Trash2 /> {t('documents.delete')}
                  </Button>
                ) : null}
                <Button onClick={() => openUpload(selected.type)}>
                  <ShieldCheck /> {t('documents.uploadAction')}
                </Button>
              </DialogFooter>
            </>
          ) : null}
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(uploadType)} onOpenChange={(open) => !open && closeUpload()}>
        <DialogContent>
          {uploadType ? (
            <>
              <DialogHeader>
                <DialogTitle>
                  {t('documents.uploadTitle', { name: docLabel(uploadType) })}
                </DialogTitle>
                <DialogDescription>{t('documents.uploadHint')}</DialogDescription>
              </DialogHeader>

              <div className="mt-4 space-y-3">
                <div>
                  <p className="text-xs font-medium text-ink-700">{t('documents.chooseFile')}</p>
                  <div className="mt-1.5 flex min-h-11 items-center gap-2 rounded-xl border border-ink-900/15 bg-white px-2 py-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={uploading}
                      onClick={() => fileInputRef.current?.click()}
                    >
                      <Upload /> Choose file
                    </Button>
                    <span className="min-w-0 flex-1 truncate text-xs text-ink-500">
                      {uploadFile
                        ? `${uploadFile.name} · ${(uploadFile.size / 1024).toFixed(0)} KB`
                        : 'No file chosen'}
                    </span>
                  </div>
                  <input
                    ref={fileInputRef}
                    id="document-file"
                    type="file"
                    accept="application/pdf,image/jpeg,image/png"
                    disabled={uploading}
                    onChange={(event) => chooseFile(event.target.files?.[0] ?? null)}
                    className="sr-only"
                    tabIndex={-1}
                  />
                </div>

                {uploadType === 'aadhaar' ? (
                  <div>
                    <label htmlFor="aadhaar-last4" className="block text-xs font-medium text-ink-700">
                      {t('documents.aadhaarLast4')}
                    </label>
                    <Input
                      id="aadhaar-last4"
                      inputMode="numeric"
                      maxLength={4}
                      value={aadhaarLast4}
                      onChange={(event) => setAadhaarLast4(event.target.value.replace(/\D/g, '').slice(0, 4))}
                      placeholder="e.g. 4821"
                      className="mt-1.5"
                      disabled={uploading}
                    />
                    <p className="mt-1 text-[11px] text-ink-500">{t('documents.aadhaarHint')}</p>
                  </div>
                ) : null}

                {previewUrl ? (
                  <img
                    src={previewUrl}
                    alt={docLabel(uploadType)}
                    className="max-h-40 w-full rounded-xl border border-ink-900/10 object-contain"
                  />
                ) : null}

                {uploading ? (
                  <div>
                    <div className="flex items-center justify-between text-[11px] text-ink-500">
                      <span>{t('documents.uploadingLabel')}</span>
                      <span>{progress}%</span>
                    </div>
                    <Progress value={progress} className="mt-1.5" />
                  </div>
                ) : null}

                {uploadError ? (
                  <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
                    {uploadError}
                  </p>
                ) : null}

                <div className="flex items-start gap-2 rounded-xl border border-ink-900/10 bg-paper p-3">
                  <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ink-500" />
                  <p className="text-[11px] leading-relaxed text-ink-500">{t('documents.reviewNote')}</p>
                </div>
              </div>

              <DialogFooter>
                <Button variant="outline" onClick={closeUpload} disabled={uploading}>
                  {t('common.cancel')}
                </Button>
                <Button onClick={() => void submitUpload()} disabled={!uploadFile || uploading}>
                  {uploading ? <RefreshCw className="animate-spin" /> : <Upload />}
                  {uploading ? t('documents.uploadingLabel') : t('documents.uploadAction')}
                </Button>
              </DialogFooter>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  )
}
