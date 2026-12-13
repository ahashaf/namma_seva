import { useCallback, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import {
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  Filter,
  Landmark,
  Search,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react'
import { PageHeader } from '../components/shared/PageHeader'
import { EligibilityBadge } from '../components/shared/StatusBadge'
import { EmptyState } from '../components/shared/EmptyState'
import { CardGridSkeleton } from '../components/shared/Loading'
import { ErrorState } from '../components/shared/ErrorState'
import { Button } from '../components/ui/button'
import { Input } from '../components/ui/input'
import { Select } from '../components/ui/select'
import { Badge } from '../components/ui/badge'
import { Progress } from '../components/ui/progress'
import { useAppStore } from '../store/useAppStore'
import { useAsyncData } from '../hooks/useAsyncData'
import { getRecommendations } from '../services/schemes.service'
import { SCHEME_DOMAINS } from '../mocks/schemes'
import { schemeText } from '../lib/schemeText'
import { cn } from '../lib/utils'
import type { EligibilityStatus, SchemeCategory, SchemeDomain } from '../types'

export function SchemesPage() {
  const { t } = useTranslation()
  const language = useAppStore((state) => state.language)
  const citizen = useAppStore((state) => state.citizen)
  const documents = useAppStore((state) => state.documents)
  const savedSchemeIds = useAppStore((state) => state.savedSchemeIds)
  const toggleSavedScheme = useAppStore((state) => state.toggleSavedScheme)
  const tamil = language === 'ta'

  const [query, setQuery] = useState('')
  const [category, setCategory] = useState<SchemeCategory | 'all'>('all')
  const [domain, setDomain] = useState<SchemeDomain | 'all'>('all')
  const [status, setStatus] = useState<EligibilityStatus | 'all'>('all')
  const [savedOnly, setSavedOnly] = useState(false)

  const documentTypes = useMemo(
    () =>
      documents
        .filter((doc) => doc.status === 'verified' || doc.status === 'available')
        .map((doc) => doc.type),
    [documents],
  )

  const loader = useCallback(
    () => getRecommendations(citizen, documentTypes),
    [citizen, documentTypes],
  )
  const { data, loading, error, reload } = useAsyncData(loader, [citizen, documentTypes])

  const filtered = useMemo(() => {
    const value = query.trim().toLowerCase()
    return (data ?? []).filter(({ scheme, result }) => {
      const matchesQuery =
        !value ||
        scheme.name.toLowerCase().includes(value) ||
        scheme.nameTa.includes(query) ||
        scheme.summary.toLowerCase().includes(value) ||
        scheme.tags.some((tag) => tag.toLowerCase().includes(value))
      const matchesCategory = category === 'all' || scheme.category === category
      const matchesDomain = domain === 'all' || scheme.domain === domain
      const matchesStatus = status === 'all' || result.status === status
      const matchesSaved = !savedOnly || savedSchemeIds.includes(scheme.id)
      return matchesQuery && matchesCategory && matchesDomain && matchesStatus && matchesSaved
    })
  }, [data, query, category, domain, status, savedOnly, savedSchemeIds])

  const counts = useMemo(() => {
    const results = data ?? []
    return {
      eligible: results.filter((item) => item.result.status === 'eligible').length,
      moreInfo: results.filter((item) => item.result.status === 'more-info').length,
      saved: savedSchemeIds.length,
    }
  }, [data, savedSchemeIds.length])

  const clearFilters = () => {
    setQuery('')
    setCategory('all')
    setDomain('all')
    setStatus('all')
    setSavedOnly(false)
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow={t('schemes.eyebrow')}
        title={t('schemes.title')}
        description={t('schemes.description')}
        actions={
          <Button asChild variant="outline" size="sm">
            <Link to="/app/assistant">
              <Sparkles /> {t('schemes.askAssistant')}
            </Link>
          </Button>
        }
      />

      <div className="grid gap-3 sm:grid-cols-3">
        {[
          { label: t('schemes.eligible'), value: counts.eligible, tone: 'text-green-800 bg-green-50 border-green-200' },
          { label: t('schemes.moreInfo'), value: counts.moreInfo, tone: 'text-amber-900 bg-amber-50 border-amber-200' },
          { label: t('schemes.savedForLater'), value: counts.saved, tone: 'text-forest-800 bg-forest-50 border-forest-200' },
        ].map((stat) => (
          <div key={stat.label} className={cn('rounded-2xl border p-4', stat.tone)}>
            <p className="text-2xl font-bold">{stat.value}</p>
            <p className="mt-0.5 text-xs font-medium">{stat.label}</p>
          </div>
        ))}
      </div>

      <div className="rounded-2xl border border-ink-900/10 bg-white p-4 shadow-soft">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t('schemes.searchPlaceholder')}
              className="pl-10"
              aria-label={t('schemes.searchLabel')}
            />
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:flex">
            <Select
              value={category}
              onChange={(event) => setCategory(event.target.value as SchemeCategory | 'all')}
              aria-label={t('schemes.levelLabel')}
              className="lg:w-[140px]"
            >
              <option value="all">{t('schemes.allLevels')}</option>
              <option value="central">{t('schemes.central')}</option>
              <option value="state">{t('schemes.state')}</option>
            </Select>
            <Select
              value={domain}
              onChange={(event) => setDomain(event.target.value as SchemeDomain | 'all')}
              aria-label={t('schemes.categoryLabel')}
              className="lg:w-[160px]"
            >
              <option value="all">{t('schemes.allCategories')}</option>
              {SCHEME_DOMAINS.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </Select>
            <Select
              value={status}
              onChange={(event) => setStatus(event.target.value as EligibilityStatus | 'all')}
              aria-label={t('schemes.statusLabel')}
              className="lg:w-[190px]"
            >
              <option value="all">{t('schemes.allStatuses')}</option>
              <option value="eligible">{t('schemes.eligible')}</option>
              <option value="more-info">{t('status.pending')}</option>
              <option value="not-met">{t('schemes.notMet')}</option>
            </Select>
            <Button
              variant={savedOnly ? 'secondary' : 'outline'}
              onClick={() => setSavedOnly((value) => !value)}
              aria-pressed={savedOnly}
              className="lg:w-auto"
            >
              <Bookmark /> {t('schemes.savedButton')}
            </Button>
          </div>
        </div>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-ink-500">
          <span>
            {t('schemes.shown', { count: filtered.length })}
            {loading ? ` · ${t('schemes.loadingResults')}` : ''}
          </span>
          <div className="flex items-center gap-2">
            <Filter className="h-3.5 w-3.5" />
            <button type="button" onClick={clearFilters} className="font-medium text-forest-800 hover:underline">
              {t('schemes.clearFilters')}
            </button>
          </div>
        </div>
      </div>

      {error ? (
        <ErrorState description={error} onRetry={reload} />
      ) : loading ? (
        <CardGridSkeleton count={6} />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={SlidersHorizontal}
          title={t('schemes.noMatch')}
          description={t('schemes.noMatchBody')}
          action={
            <Button variant="outline" size="sm" onClick={clearFilters}>
              {t('schemes.clearFilters')}
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map(({ scheme, result }) => {
            const saved = savedSchemeIds.includes(scheme.id)
            const ready = scheme.requiredDocuments.filter((doc) => documentTypes.includes(doc)).length
            const progress = Math.round((ready / scheme.requiredDocuments.length) * 100)
            const text = schemeText(scheme, tamil)
            return (
              <div
                key={scheme.id}
                className="flex flex-col rounded-2xl border border-ink-900/10 bg-white p-5 shadow-soft transition hover:border-forest-200 hover:shadow-lift"
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-forest-50 text-forest-700">
                    <Landmark className="h-4 w-4" />
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      toggleSavedScheme(scheme.id)
                      toast.success(saved ? t('schemes.removedToast') : t('schemes.savedToast'), {
                        description: text.name,
                      })
                    }}
                    className={cn(
                      'flex min-h-9 min-w-9 items-center justify-center gap-1.5 rounded-lg border px-2 text-xs font-semibold transition',
                      saved
                        ? 'border-forest-300 bg-forest-50 text-forest-800'
                        : 'border-ink-900/10 text-ink-500 hover:bg-paper',
                    )}
                    aria-pressed={saved}
                    aria-label={
                      saved
                        ? t('schemes.unsaveAria', { name: text.name })
                        : t('schemes.saveAria', { name: text.name })
                    }
                  >
                    {saved ? <BookmarkCheck className="h-4 w-4" /> : <Bookmark className="h-4 w-4" />}
                    {saved ? t('schemes.saved') : t('schemes.save')}
                  </button>
                </div>
                <h2 className="mt-3 text-base font-semibold leading-snug text-ink-900">{text.name}</h2>
                <p className="mt-0.5 text-[11px] font-medium uppercase tracking-wide text-ink-400">
                  {scheme.category === 'central' ? t('scheme.central') : t('scheme.state', { state: scheme.state })} ·{' '}
                  {scheme.domain}
                </p>
                <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-ink-500">{text.summary}</p>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <EligibilityBadge status={result.status} />
                  <Badge variant="muted">{scheme.benefitAmount}</Badge>
                </div>

                <div className="mt-4">
                  <div className="flex items-center justify-between text-[11px] text-ink-500">
                    <span>{t('schemes.documentReadiness')}</span>
                    <span className="font-semibold text-ink-700">
                      {ready}/{scheme.requiredDocuments.length}
                    </span>
                  </div>
                  <Progress value={progress} className="mt-1.5 h-1.5" />
                </div>

                <Button asChild variant="secondary" className="mt-4 w-full">
                  <Link to={`/app/schemes/${scheme.id}`}>
                    {t('schemes.viewDetails')} <ArrowRight />
                  </Link>
                </Button>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
