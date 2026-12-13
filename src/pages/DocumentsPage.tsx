import { useCallback, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import {
  CalendarDays,
  CheckCircle2,
  FileCheck2,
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
import { ErrorState } from '../components/shared/ErrorState'
import { Button } from '../components/ui/button'
import { Card, CardContent } from '../components/ui/card'
import { Badge } from '../components/ui/badge'
import { Progress } from '../components/ui/progress'
import { Select } from '../components/ui/select'
import { Input } from '../components/ui/input'
import { Skeleton } from '../components/ui/skeleton'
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
import { useAsyncData } from '../hooks/useAsyncData'
import { fetchDocumentReadiness, getDocumentFileUrl } from '../services/documents.service'
import { DOCUMENT_META, DOCUMENT_META_MAP } from '../mocks/documents'
import { SCHEMES } from '../mocks/schemes'
import { cn, formatDate } from '../lib/utils'
import type { DocumentRecord, DocumentStatus, DocumentType } from '../types'

export function DocumentsPage() {
  const documents = useAppStore((state) => state.documents)
  const uploadCitizenDocument = useAppStore((state) => state.uploadCitizenDocument)
  const deleteCitizenDocument = useAppStore((state) => state.deleteCitizenDocument)
  const [filter, setFilter] = useState<'all' | DocumentStatus>('all')
  const [query, setQuery] = useState('')
  const [schemeId, setSchemeId] = useState('pm-ujjwala')
  const [selected, setSelected] = useState<DocumentRecord | null>(null)
  const [uploadType, setUploadType] = useState<DocumentType | null>(null)
  const [uploadFile, setUploadFile] = useState<File | null>(null)
  const [aadhaarLast4, setAadhaarLast4] = useState('')
  const [progress, setProgress] = useState(0)
  const [uploading, setUploading] = useState(false)
  const [uploadError, setUploadError] = useState<string | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)

  const availableDocs = useMemo(
    () =>
      documents
        .filter((doc) => doc.status === 'verified' || doc.status === 'available')
        .map((doc) => doc.type),
    [documents],
  )
  const expiredDocs = documents.filter((doc) => doc.status === 'expired').map((doc) => doc.type)

  const readinessLoader = useCallback(
    () =>
      fetchDocumentReadiness({
        schemeId,
        documentTypes: availableDocs,
        expiredTypes: expiredDocs,
      }),
    [schemeId, availableDocs, expiredDocs],
  )
  const { data: readiness, loading: readinessLoading, error: readinessError, reload } =
    useAsyncData(readinessLoader, [readinessLoader])

  const recordsFor = (type: DocumentType) => documents.find((doc) => doc.type === type)

  const filteredDocs = DOCUMENT_META.filter((meta) => {
    const record = recordsFor(meta.type)
    const value = query.trim().toLowerCase()
    const matchesQuery = !value || meta.label.toLowerCase().includes(value)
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
      setUploadError('Only PDF, JPG and PNG files are accepted.')
      setUploadFile(null)
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      setUploadError('The file must be 5 MB or smaller.')
      setUploadFile(null)
      return
    }
    setUploadFile(file)
    if (file.type.startsWith('image/')) setPreviewUrl(URL.createObjectURL(file))
  }

  const submitUpload = async () => {
    if (!uploadType || !uploadFile || uploading) return
    if (uploadType === 'aadhaar' && aadhaarLast4 && !/^\d{4}$/.test(aadhaarLast4)) {
      setUploadError('Enter only the last 4 digits of Aadhaar.')
      return
    }
    setUploading(true)
    setUploadError(null)
    try {
      await uploadCitizenDocument(uploadType, uploadFile, aadhaarLast4 || undefined, setProgress)
      toast.success(`${DOCUMENT_META_MAP[uploadType].label} uploaded`, {
        description: 'It is pending review. An officer verifies it before it counts as verified.',
      })
      setSelected(null)
      closeUpload()
    } catch (error) {
      setUploadError(error instanceof Error ? error.message : 'The upload failed. Please try again.')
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
      toast.error('Could not open the document', {
        description: error instanceof Error ? error.message : 'Please try again.',
      })
    }
  }

  const removeRecord = async (record: DocumentRecord) => {
    if (!record.id) return
    try {
      await deleteCitizenDocument(record.id)
      setSelected(null)
      toast.success('Document deleted')
    } catch (error) {
      toast.error('Could not delete the document', {
        description: error instanceof Error ? error.message : 'Please try again.',
      })
    }
  }

  const schemesUsing = (type: DocumentType) => SCHEMES.filter((scheme) => scheme.requiredDocuments.includes(type))

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Digital Document Hub"
        title="Know what is ready before you apply"
        description="Your document wallet with masked references. Compare it with a scheme checklist in one view."
        actions={
          <Button asChild variant="outline" size="sm">
            <Link to="/app/schemes">
              <Search /> Check scheme documents
            </Link>
          </Button>
        }
      />

      <div className="grid gap-3 sm:grid-cols-4">
        {[
          { label: 'Verified', value: counts.verified, tone: 'text-green-800 bg-green-50' },
          { label: 'Available', value: counts.available, tone: 'text-forest-800 bg-forest-50' },
          { label: 'Not added', value: counts.missing, tone: 'text-amber-900 bg-amber-50' },
          { label: 'Expired', value: counts.expired, tone: 'text-red-800 bg-red-50' },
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
              {(
                [
                  { key: 'all', label: 'All' },
                  { key: 'verified', label: 'Verified' },
                  { key: 'available', label: 'Available' },
                  { key: 'missing', label: 'Not added' },
                  { key: 'expired', label: 'Expired' },
                ] as const
              ).map((item) => (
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
                placeholder="Find a document"
                className="h-9 pl-8 text-xs"
                aria-label="Search documents"
              />
            </div>
          </div>

          {filteredDocs.length === 0 ? (
            <EmptyState
              icon={FolderOpen}
              title="No documents in this filter"
              description="Change the status filter or search for another document type."
              action={
                <Button variant="outline" size="sm" onClick={() => { setFilter('all'); setQuery('') }}>
                  Clear filters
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
                    <h2 className="mt-3 text-sm font-semibold text-ink-900">{meta.label}</h2>
                    <p className="text-xs text-ink-500">{meta.description}</p>

                    <dl className="mt-3 space-y-1.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <dt className="text-ink-500">Reference</dt>
                        <dd className="font-mono text-[11px] font-medium text-ink-800">
                          {record?.maskedReference ?? 'Not added'}
                        </dd>
                      </div>
                      {record?.expiresOn ? (
                        <div className="flex items-center justify-between gap-2">
                          <dt className="text-ink-500">Valid until</dt>
                          <dd
                            className={cn(
                              'font-medium',
                              status === 'expired' ? 'text-red-700' : 'text-ink-800',
                            )}
                          >
                            {formatDate(record.expiresOn)}
                          </dd>
                        </div>
                      ) : null}
                      <div className="flex items-start justify-between gap-2">
                        <dt className="text-ink-500">Used by</dt>
                        <dd className="text-right text-[11px] text-ink-700">
                          {schemes.length ? `${schemes.length} scheme${schemes.length > 1 ? 's' : ''}` : 'No schemes'}
                        </dd>
                      </div>
                    </dl>

                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <Button size="sm" variant="outline" onClick={() => setSelected(record ?? {
                        type: meta.type,
                        status: 'missing',
                        maskedReference: 'Not added',
                      })}>
                        View details
                      </Button>
                      {status === 'missing' ? (
                        <Button size="sm" variant="secondary" onClick={() => openUpload(meta.type)}>
                          <Upload /> Upload
                        </Button>
                      ) : status === 'expired' ? (
                        <Button size="sm" variant="secondary" onClick={() => openUpload(meta.type)}>
                          <RefreshCw /> Replace
                        </Button>
                      ) : (
                        <Button size="sm" variant="secondary" onClick={() => openUpload(meta.type)}>
                          <Upload /> Replace
                        </Button>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          )}

          <div className="rounded-2xl border border-ink-900/10 bg-white p-4">
            <h2 className="text-sm font-semibold text-ink-900">Supporting records</h2>
            <p className="mt-0.5 text-xs text-ink-500">
              Additional records used by specific schemes. They are not part of the seven core cards.
            </p>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {DOCUMENT_META.filter((meta) => !meta.inHub).map((meta) => {
                const record = recordsFor(meta.type)
                return (
                  <div
                    key={meta.type}
                    className="flex items-center justify-between gap-2 rounded-xl border border-ink-900/10 px-3 py-2.5"
                  >
                    <div>
                      <p className="text-sm font-medium text-ink-900">{meta.label}</p>
                      <p className="font-mono text-[11px] text-ink-500">
                        {record?.maskedReference ?? 'Not added'}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <DocumentStatusBadge status={record?.status ?? 'missing'} />
                      {record?.status === 'missing' ? (
                        <Button size="icon-sm" variant="outline" onClick={() => openUpload(meta.type)} aria-label={`Upload ${meta.label}`}>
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
                  <h2 className="text-sm font-semibold text-ink-900">Document readiness</h2>
                  <p className="text-[11px] text-ink-500">Compare your wallet with a scheme</p>
                </div>
              </div>

              <label htmlFor="readiness-scheme" className="mt-4 block text-xs font-medium text-ink-700">
                Select a scheme
              </label>
              <Select
                id="readiness-scheme"
                className="mt-1.5"
                value={schemeId}
                onChange={(event) => setSchemeId(event.target.value)}
              >
                {SCHEMES.map((scheme) => (
                  <option key={scheme.id} value={scheme.id}>
                    {scheme.name}
                  </option>
                ))}
              </Select>

              {readinessError ? (
                <div className="mt-3">
                  <ErrorState description={readinessError} onRetry={reload} />
                </div>
              ) : readinessLoading ? (
                <div className="mt-4 space-y-2">
                  <Skeleton className="h-3 w-1/3" />
                  <Skeleton className="h-2 w-full" />
                  <Skeleton className="h-14 w-full" />
                </div>
              ) : readiness ? (
                <>
                  <div className="mt-4 flex items-start justify-between gap-2">
                    <p className="text-xs text-ink-500">{readiness.schemeName}</p>
                    <span className="text-xs font-semibold text-forest-800">{readiness.progress}%</span>
                  </div>
                  <Progress value={readiness.progress} className="mt-1.5" />

                  <div className="mt-4 space-y-2">
                    {readiness.available.length ? (
                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-wide text-green-800">
                          Available ({readiness.available.length})
                        </p>
                        <ul className="mt-1 space-y-1">
                          {readiness.available.map((doc) => (
                            <li key={doc} className="flex items-center gap-1.5 text-xs text-ink-700">
                              <CheckCircle2 className="h-3.5 w-3.5 text-green-700" />
                              {DOCUMENT_META_MAP[doc].label}
                            </li>
                          ))}
                        </ul>
                      </div>
                    ) : null}
                    {readiness.missing.length ? (
                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-wide text-amber-800">
                          Missing ({readiness.missing.length})
                        </p>
                        <ul className="mt-1 space-y-1">
                          {readiness.missing.map((doc) => (
                            <li key={doc} className="flex items-center gap-1.5 text-xs text-ink-700">
                              <FileCheck2 className="h-3.5 w-3.5 text-amber-600" />
                              {DOCUMENT_META_MAP[doc].label}
                            </li>
                          ))}
                        </ul>
                      </div>
                    ) : null}
                    {readiness.expired.length ? (
                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-wide text-red-800">
                          Expired ({readiness.expired.length})
                        </p>
                        <ul className="mt-1 space-y-1">
                          {readiness.expired.map((doc) => (
                            <li key={doc} className="flex items-center gap-1.5 text-xs text-ink-700">
                              <CalendarDays className="h-3.5 w-3.5 text-red-600" />
                              {DOCUMENT_META_MAP[doc].label}
                            </li>
                          ))}
                        </ul>
                      </div>
                    ) : null}
                  </div>

                  <div className="mt-4 rounded-xl bg-paper p-3">
                    <p className="text-xs font-semibold text-ink-700">Next steps</p>
                    <ul className="mt-1.5 space-y-1.5">
                      {readiness.nextSteps.map((step) => (
                        <li key={step} className="text-xs leading-relaxed text-ink-600">
                          • {step}
                        </li>
                      ))}
                    </ul>
                  </div>
                  <Button asChild size="sm" className="mt-3 w-full">
                    <Link to={`/app/schemes/${readiness.schemeId}`}>Open scheme details</Link>
                  </Button>
                </>
              ) : null}
            </CardContent>
          </Card>

          <div className="rounded-2xl border border-emeraldteal-200 bg-emeraldteal-50 p-4 text-emeraldteal-900">
            <p className="flex items-center gap-1.5 text-xs font-semibold">
              <Lock className="h-3.5 w-3.5" /> Masked references only
            </p>
            <p className="mt-1 text-xs leading-relaxed">
              References are masked for privacy. No identity numbers, document files or biometric
              data are collected or stored.
            </p>
          </div>
        </aside>
      </div>

      <Dialog open={Boolean(selected)} onOpenChange={(open) => !open && setSelected(null)}>
        <DialogContent>
          {selected ? (
            <>
              <DialogHeader>
                <DialogTitle>{DOCUMENT_META_MAP[selected.type].label}</DialogTitle>
                <DialogDescription>{DOCUMENT_META_MAP[selected.type].description}</DialogDescription>
              </DialogHeader>
              <div className="mt-4 space-y-3">
                <div className="flex items-center justify-between rounded-xl bg-paper p-3">
                  <span className="text-xs text-ink-500">Status</span>
                  <DocumentStatusBadge status={selected.status} />
                </div>
                <div className="flex items-center justify-between rounded-xl bg-paper p-3">
                  <span className="text-xs text-ink-500">Masked reference</span>
                  <span className="font-mono text-xs font-medium text-ink-900">
                    {selected.maskedReference}
                  </span>
                </div>
                {selected.issuedOn ? (
                  <div className="flex items-center justify-between rounded-xl bg-paper p-3">
                    <span className="text-xs text-ink-500">Issued on</span>
                    <span className="text-xs font-medium text-ink-900">{formatDate(selected.issuedOn)}</span>
                  </div>
                ) : null}
                {selected.expiresOn ? (
                  <div className="flex items-center justify-between rounded-xl bg-paper p-3">
                    <span className="text-xs text-ink-500">Expires on</span>
                    <span className="text-xs font-medium text-ink-900">{formatDate(selected.expiresOn)}</span>
                  </div>
                ) : null}
                {selected.note ? <p className="text-xs leading-relaxed text-ink-500">{selected.note}</p> : null}
                {selected.reviewStatus ? (
                  <div className="flex items-center justify-between rounded-xl bg-paper p-3">
                    <span className="text-xs text-ink-500">Review</span>
                    <span className="text-xs font-medium text-ink-900">
                      {selected.reviewStatus === 'pending_review'
                        ? 'Pending review by an officer'
                        : selected.reviewStatus === 'verified'
                          ? 'Verified by an officer'
                          : 'Rejected — upload a new copy'}
                    </span>
                  </div>
                ) : null}
                {selected.fileName ? (
                  <div className="flex items-center justify-between gap-2 rounded-xl bg-paper p-3">
                    <span className="text-xs text-ink-500">File</span>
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
                  <p className="text-xs font-semibold text-ink-900">Required by these schemes</p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {schemesUsing(selected.type).length ? (
                      schemesUsing(selected.type).map((scheme) => (
                        <Badge key={scheme.id} variant="outline">
                          {scheme.name}
                        </Badge>
                      ))
                    ) : (
                      <p className="text-xs text-ink-500">No scheme in the catalogue requires this record.</p>
                    )}
                  </div>
                </div>
                <div className="flex items-start gap-2 rounded-xl border border-ink-900/10 bg-paper p-3">
                  <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ink-500" />
                  <p className="text-[11px] leading-relaxed text-ink-500">
                    This is a masked record. Namma Seva does not verify documents or connect to any
                    issuing authority.
                  </p>
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setSelected(null)}>
                  Close
                </Button>
                {selected.id ? (
                  <Button variant="outline" onClick={() => void removeRecord(selected)}>
                    <Trash2 /> Delete
                  </Button>
                ) : null}
                <Button onClick={() => openUpload(selected.type)}>
                  <ShieldCheck /> {selected.status === 'missing' ? 'Upload document' : 'Replace document'}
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
                <DialogTitle>Upload {DOCUMENT_META_MAP[uploadType].label}</DialogTitle>
                <DialogDescription>
                  PDF, JPG or PNG up to 5 MB. Your file is stored on the Namma Seva server and is
                  visible only to you and a reviewing officer.
                </DialogDescription>
              </DialogHeader>

              <div className="mt-4 space-y-3">
                <div>
                  <label htmlFor="document-file" className="block text-xs font-medium text-ink-700">
                    Choose a file
                  </label>
                  <input
                    id="document-file"
                    type="file"
                    accept="application/pdf,image/jpeg,image/png"
                    disabled={uploading}
                    onChange={(event) => chooseFile(event.target.files?.[0] ?? null)}
                    className="mt-1.5 block w-full rounded-xl border border-ink-900/15 bg-white px-3 py-2 text-xs text-ink-700 file:mr-3 file:rounded-lg file:border-0 file:bg-forest-50 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-forest-800"
                  />
                  {uploadFile ? (
                    <p className="mt-1 text-[11px] text-ink-500">
                      {uploadFile.name} · {(uploadFile.size / 1024).toFixed(0)} KB
                    </p>
                  ) : null}
                </div>

                {uploadType === 'aadhaar' ? (
                  <div>
                    <label htmlFor="aadhaar-last4" className="block text-xs font-medium text-ink-700">
                      Last 4 digits of Aadhaar (optional)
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
                    <p className="mt-1 text-[11px] text-ink-500">
                      Never enter the full Aadhaar number. The mask is stored, not the number.
                    </p>
                  </div>
                ) : null}

                {previewUrl ? (
                  <img
                    src={previewUrl}
                    alt="Selected document preview"
                    className="max-h-40 w-full rounded-xl border border-ink-900/10 object-contain"
                  />
                ) : null}

                {uploading ? (
                  <div>
                    <div className="flex items-center justify-between text-[11px] text-ink-500">
                      <span>Uploading…</span>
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
                  <p className="text-[11px] leading-relaxed text-ink-500">
                    An uploaded document is marked “pending review”. It becomes “verified” only after
                    an officer checks it.
                  </p>
                </div>
              </div>

              <DialogFooter>
                <Button variant="outline" onClick={closeUpload} disabled={uploading}>
                  Cancel
                </Button>
                <Button onClick={() => void submitUpload()} disabled={!uploadFile || uploading}>
                  {uploading ? <RefreshCw className="animate-spin" /> : <Upload />}
                  {uploading ? 'Uploading…' : 'Upload document'}
                </Button>
              </DialogFooter>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  )
}
