import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowRight,
  ChevronRight,
  Copy,
  Inbox,
  RefreshCw,
  Search,
  SlidersHorizontal,
} from 'lucide-react'
import { toast } from 'sonner'
import { PageHeader } from '../../components/shared/PageHeader'
import { GrievanceStatusBadge } from '../../components/shared/StatusBadge'
import { EmptyState } from '../../components/shared/EmptyState'
import { Input } from '../../components/ui/input'
import { Select } from '../../components/ui/select'
import { Badge } from '../../components/ui/badge'
import { Button } from '../../components/ui/button'
import { useAppStore } from '../../store/useAppStore'
import { GRIEVANCE_CATEGORY_LABELS, GRIEVANCE_STATUS_LABELS } from '../../mocks/grievances'
import { formatDate, relativeTime } from '../../lib/utils'
import type { GrievanceCategory, GrievanceStatus, Priority } from '../../types'

const PRIORITY_WEIGHT: Record<Priority, number> = { high: 0, medium: 1, low: 2 }

export function OfficerQueuePage() {
  const grievances = useAppStore((state) => state.grievances)
  const syncFromBackend = useAppStore((state) => state.syncFromBackend)
  const [refreshing, setRefreshing] = useState(false)
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState<GrievanceStatus | 'open' | 'all'>('open')
  const [category, setCategory] = useState<GrievanceCategory | 'all'>('all')
  const [priority, setPriority] = useState<Priority | 'all'>('all')
  const [sort, setSort] = useState<'priority' | 'newest' | 'oldest'>('priority')

  // Load the newest complaints when the queue opens, not only on sign-in.
  useEffect(() => {
    void syncFromBackend()
  }, [syncFromBackend])

  const refresh = async () => {
    setRefreshing(true)
    try {
      await syncFromBackend()
      toast.success('Queue refreshed')
    } finally {
      setRefreshing(false)
    }
  }

  const duplicateRefs = useMemo(() => {
    const map = new Map<string, number>()
    grievances.forEach((item) => {
      const key = `${item.category}-${item.location.ward.toLowerCase().trim()}`
      map.set(key, (map.get(key) ?? 0) + 1)
    })
    const duplicates = new Set<string>()
    grievances.forEach((item) => {
      const key = `${item.category}-${item.location.ward.toLowerCase().trim()}`
      if ((map.get(key) ?? 0) > 1 && item.status !== 'resolved') duplicates.add(item.id)
    })
    return duplicates
  }, [grievances])

  const filtered = useMemo(() => {
    const value = query.trim().toLowerCase()
    return grievances
      .filter((item) => {
        const matchesQuery =
          !value ||
          item.reference.toLowerCase().includes(value) ||
          item.title.toLowerCase().includes(value) ||
          item.citizenName.toLowerCase().includes(value) ||
          item.location.ward.toLowerCase().includes(value) ||
          item.location.address.toLowerCase().includes(value)
        const matchesStatus =
          status === 'all' || (status === 'open' ? item.status !== 'resolved' : item.status === status)
        const matchesCategory = category === 'all' || item.category === category
        const matchesPriority = priority === 'all' || item.priority === priority
        return matchesQuery && matchesStatus && matchesCategory && matchesPriority
      })
      .sort((a, b) => {
        if (sort === 'newest') return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        if (sort === 'oldest') return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
        const byPriority = PRIORITY_WEIGHT[a.priority] - PRIORITY_WEIGHT[b.priority]
        return byPriority !== 0
          ? byPriority
          : new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
      })
  }, [grievances, query, status, category, priority, sort])

  const clearFilters = () => {
    setQuery('')
    setStatus('open')
    setCategory('all')
    setPriority('all')
    setSort('priority')
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Complaint queue"
        title="Incoming citizen grievances"
        description="Search, filter and open complaints. Each record carries photo evidence, a AI summary and a full status history."
        actions={
          <div className="flex items-center gap-2">
            <Badge variant="amber">{filtered.length} in view</Badge>
            <Button size="sm" variant="outline" onClick={() => void refresh()} disabled={refreshing}>
              <RefreshCw className={refreshing ? 'animate-spin' : undefined} /> Refresh
            </Button>
          </div>
        }
      />

      <div className="rounded-2xl border border-ink-900/10 bg-white p-4 shadow-soft">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search reference, citizen, ward or title…"
              className="pl-10"
              aria-label="Search complaints"
            />
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Select
              value={status}
              onChange={(event) => setStatus(event.target.value as GrievanceStatus | 'open' | 'all')}
              aria-label="Filter by status"
            >
              <option value="open">Open complaints</option>
              <option value="all">All statuses</option>
              {Object.entries(GRIEVANCE_STATUS_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
            <Select
              value={category}
              onChange={(event) => setCategory(event.target.value as GrievanceCategory | 'all')}
              aria-label="Filter by category"
            >
              <option value="all">All categories</option>
              {Object.entries(GRIEVANCE_CATEGORY_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
            <Select
              value={priority}
              onChange={(event) => setPriority(event.target.value as Priority | 'all')}
              aria-label="Filter by priority"
            >
              <option value="all">Any priority</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </Select>
            <Select
              value={sort}
              onChange={(event) => setSort(event.target.value as 'priority' | 'newest' | 'oldest')}
              aria-label="Sort complaints"
            >
              <option value="priority">Priority first</option>
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
            </Select>
          </div>
        </div>
        <div className="mt-2 flex items-center justify-between text-xs text-ink-500">
          <span>
            {filtered.length} complaint{filtered.length === 1 ? '' : 's'} · duplicate check runs across
            ward and category
          </span>
          <button type="button" onClick={clearFilters} className="inline-flex items-center gap-1 font-medium text-forest-800 hover:underline">
            <SlidersHorizontal className="h-3.5 w-3.5" /> Reset filters
          </button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={Inbox}
          title="No complaints match these filters"
          description="Reset the filters or choose a wider status range."
          action={
            <Button variant="outline" size="sm" onClick={clearFilters}>
              Reset filters
            </Button>
          }
        />
      ) : (
        <>
          <div className="hidden overflow-hidden rounded-2xl border border-ink-900/10 bg-white shadow-soft lg:block">
            <table className="w-full text-left text-sm">
              <caption className="sr-only">Citizen complaints</caption>
              <thead className="border-b border-ink-900/10 bg-paper/70 text-xs uppercase tracking-wide text-ink-500">
                <tr>
                  <th scope="col" className="px-4 py-3 font-semibold">Complaint</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Category</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Ward</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Priority</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Status</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Updated</th>
                  <th scope="col" className="px-4 py-3 font-semibold text-right">Open</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-900/5">
                {filtered.map((complaint) => (
                  <tr key={complaint.id} className="transition hover:bg-paper/60">
                    <td className="max-w-[320px] px-4 py-3">
                      <div className="flex items-start gap-2">
                        <div className="min-w-0">
                          <Link
                            to={`/officer/queue/${complaint.id}`}
                            className="block truncate font-medium text-ink-900 hover:text-forest-800"
                          >
                            {complaint.title}
                          </Link>
                          <p className="text-[11px] text-ink-500">
                            {complaint.reference} · {complaint.citizenName}
                          </p>
                          <div className="mt-1 flex flex-wrap gap-1">
                            {duplicateRefs.has(complaint.id) || complaint.aiAnalysis.duplicateOf ? (
                              <Badge variant="warning">
                                <Copy className="h-3 w-3" /> Possible duplicate
                              </Badge>
                            ) : null}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs text-ink-600">{GRIEVANCE_CATEGORY_LABELS[complaint.category]}</td>
                    <td className="px-4 py-3 text-xs text-ink-600">{complaint.location.ward}</td>
                    <td className="px-4 py-3">
                      <span
                        className={
                          complaint.priority === 'high'
                            ? 'inline-flex items-center gap-1 text-xs font-semibold text-red-700'
                            : complaint.priority === 'medium'
                              ? 'inline-flex items-center gap-1 text-xs font-semibold text-amber-700'
                              : 'inline-flex items-center gap-1 text-xs font-semibold text-ink-500'
                        }
                      >
                        {complaint.priority === 'high' ? <AlertTriangle className="h-3.5 w-3.5" /> : null}
                        {complaint.priority}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <GrievanceStatusBadge status={complaint.status} />
                    </td>
                    <td className="px-4 py-3 text-xs text-ink-500">
                      <span className="block">{relativeTime(complaint.updatedAt)}</span>
                      <span className="text-[10px] text-ink-400">{formatDate(complaint.createdAt)}</span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Button asChild size="sm" variant="outline">
                        <Link to={`/officer/queue/${complaint.id}`} aria-label={`Open ${complaint.reference}`}>
                          View <ChevronRight />
                        </Link>
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <ul className="space-y-2 lg:hidden">
            {filtered.map((complaint) => (
              <li key={complaint.id} className="rounded-2xl border border-ink-900/10 bg-white p-4 shadow-soft">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-ink-900">{complaint.title}</p>
                    <p className="text-[11px] text-ink-500">
                      {complaint.reference} · {complaint.citizenName}
                    </p>
                  </div>
                  <GrievanceStatusBadge status={complaint.status} />
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <Badge variant="outline">{GRIEVANCE_CATEGORY_LABELS[complaint.category]}</Badge>
                  <Badge variant="muted">{complaint.location.ward}</Badge>
                  <Badge variant={complaint.priority === 'high' ? 'danger' : complaint.priority === 'medium' ? 'warning' : 'muted'}>
                    {complaint.priority}
                  </Badge>
                  {duplicateRefs.has(complaint.id) || complaint.aiAnalysis.duplicateOf ? (
                    <Badge variant="warning">
                      <Copy className="h-3 w-3" /> Duplicate?
                    </Badge>
                  ) : null}
                </div>
                <p className="mt-2 text-[11px] text-ink-500">Updated {relativeTime(complaint.updatedAt)}</p>
                <Button asChild size="sm" className="mt-3 w-full">
                  <Link to={`/officer/queue/${complaint.id}`}>
                    Review complaint <ArrowRight />
                  </Link>
                </Button>
              </li>
            ))}
          </ul>
        </>
      )}

          </div>
  )
}
