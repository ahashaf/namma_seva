import { useCallback, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import {
  ArrowRight,
  Bookmark,
  CalendarClock,
  Check,
  CheckCircle2,
  ChevronDown,
  ClipboardList,
  Clock,
  FileCheck2,
  Flame,
  ListChecks,
  MapPin,
  Megaphone,
  RotateCcw,
  Search,
  ShoppingBasket,
  Sparkles,
  X,
} from 'lucide-react'
import { PageHeader } from '../components/shared/PageHeader'
import { EligibilityBadge, GrievanceStatusBadge, ServiceStatusBadge } from '../components/shared/StatusBadge'
import { EmptyState } from '../components/shared/EmptyState'
import { StatusTimeline } from '../components/shared/Timeline'
import { ConfirmDialog } from '../components/shared/ConfirmDialog'
import { Button } from '../components/ui/button'
import { Card, CardContent } from '../components/ui/card'
import { Badge } from '../components/ui/badge'
import { Input } from '../components/ui/input'
import { Select } from '../components/ui/select'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs'
import { useAppStore } from '../store/useAppStore'
import { useAsyncData } from '../hooks/useAsyncData'
import { getRecommendations } from '../services/schemes.service'
import { GRIEVANCE_CATEGORY_LABELS } from '../mocks/grievances'
import { SAMPLE_LPG, SAMPLE_RATION } from '../mocks/services'
import { cn, formatDate, formatDateTime } from '../lib/utils'
import type { ActionCategory, ActionStatus, Grievance, Priority } from '../types'

const ACTION_CATEGORY_LABELS: Record<ActionCategory, string> = {
  benefit: 'Benefit',
  scheme: 'Scheme',
  document: 'Document',
  grievance: 'Grievance',
  service: 'Service',
  reminder: 'Reminder',
}

const PRIORITY_ORDER: Record<Priority, number> = { high: 0, medium: 1, low: 2 }

export function ActivityPage() {
  const citizen = useAppStore((state) => state.citizen)
  const documents = useAppStore((state) => state.documents)
  const actions = useAppStore((state) => state.actions)
  const grievances = useAppStore((state) => state.grievances)
  const serviceRequests = useAppStore((state) => state.serviceRequests)
  const savedSchemeIds = useAppStore((state) => state.savedSchemeIds)
  const completeAction = useAppStore((state) => state.completeAction)
  const dismissAction = useAppStore((state) => state.dismissAction)
  const reopenAction = useAppStore((state) => state.reopenAction)
  const confirmResolution = useAppStore((state) => state.confirmResolution)
  const reopenGrievance = useAppStore((state) => state.reopenGrievance)
  const linkedUtilities = useAppStore((state) => state.linkedUtilities)

  const [query, setQuery] = useState('')
  const [category, setCategory] = useState<ActionCategory | 'all'>('all')
  const [priority, setPriority] = useState<Priority | 'all'>('all')
  const [status, setStatus] = useState<ActionStatus | 'all'>('all')
  const [grievanceStatus, setGrievanceStatus] = useState<'all' | 'open' | 'resolved'>('all')
  const [expanded, setExpanded] = useState<string | null>(null)
  const [resolving, setResolving] = useState<Grievance | null>(null)
  const [reopening, setReopening] = useState<Grievance | null>(null)
  const [working, setWorking] = useState(false)

  const availableDocs = useMemo(
    () =>
      documents
        .filter((doc) => doc.status === 'verified' || doc.status === 'available')
        .map((doc) => doc.type),
    [documents],
  )

  // Recommendations come from the API rules engine in live mode (stored
  // profile), and from the bundled catalogue in the local demo only.
  const recommendationLoader = useCallback(
    () => getRecommendations(citizen, availableDocs),
    [citizen, availableDocs],
  )
  const { data: recommendations = [] } = useAsyncData(recommendationLoader, [recommendationLoader])
  const recommended = useMemo(
    () => (recommendations ?? []).filter((item) => item.result.status !== 'not-met').slice(0, 3),
    [recommendations],
  )

  const myGrievances = grievances.filter((item) => item.citizenId === citizen.id)
  const openComplaints = myGrievances.filter((item) => item.status !== 'resolved')

  const filteredActions = actions
    .filter((action) => {
      const value = query.trim().toLowerCase()
      return (
        (!value || action.title.toLowerCase().includes(value) || action.description.toLowerCase().includes(value)) &&
        (category === 'all' || action.category === category) &&
        (priority === 'all' || action.priority === priority) &&
        (status === 'all' || action.status === status)
      )
    })
    .sort((a, b) => PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority])

  const pendingActions = filteredActions.filter((action) => action.status !== 'done')
  const completedActions = actions.filter((action) => action.status === 'done')

  const filteredGrievances = myGrievances.filter((item) => {
    if (grievanceStatus === 'open') return item.status !== 'resolved'
    if (grievanceStatus === 'resolved') return item.status === 'resolved'
    return true
  })

  const reminders = [
    {
      id: 'rem-ration',
      title: 'Ration collection',
      detail: `${SAMPLE_RATION.distributionMonth} · ${SAMPLE_RATION.shop.name}`,
      date: SAMPLE_RATION.reminderDate,
      icon: ShoppingBasket,
      to: '/app/services?tab=ration',
    },
    {
      id: 'rem-lpg',
      title: 'LPG refill estimate',
      detail: SAMPLE_LPG.provider,
      date: SAMPLE_LPG.estimatedNextRefill,
      icon: Flame,
      to: '/app/services?tab=lpg',
    },
    {
      id: 'rem-doc',
      title: 'Check income certificate validity',
      detail: 'Document Hub review',
      date: documents.find((doc) => doc.type === 'income-certificate')?.expiresOn ?? new Date().toISOString(),
      icon: FileCheck2,
      to: '/app/documents',
    },
  ].filter((reminder) => {
    if (reminder.id === 'rem-ration') return linkedUtilities.ration
    if (reminder.id === 'rem-lpg') return linkedUtilities.lpg
    return true
  })

  const handleComplete = (id: string, title: string) => {
    completeAction(id)
    toast.success('Task completed', { description: title })
  }

  const handleDismiss = (id: string, title: string) => {
    dismissAction(id)
    toast.success('Reminder dismissed', { description: title })
  }

  const handleReopenAction = (id: string) => {
    reopenAction(id)
    toast.success('Task moved back to pending')
  }

  const submitResolve = async () => {
    if (!resolving) return
    setWorking(true)
    await confirmResolution(resolving.id)
    setWorking(false)
    toast.success('Resolution confirmed', { description: `${resolving.reference} is marked resolved.` })
    setResolving(null)
  }

  const submitReopen = async () => {
    if (!reopening) return
    setWorking(true)
    await reopenGrievance(reopening.id)
    setWorking(false)
    toast.success('Complaint reopened', { description: `${reopening.reference} is back in progress.` })
    setReopening(null)
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Citizen Action Centre"
        title="Everything you need to do, in one list"
        description="Tasks, saved schemes, complaints and service requests share one status model."
        actions={
          <Button asChild size="sm" variant="outline">
            <Link to="/app/schemes">
              <Sparkles /> Find benefits
            </Link>
          </Button>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: 'Pending tasks', value: actions.filter((a) => a.status !== 'done').length, icon: ListChecks, to: '/app/activity' },
          { label: 'Open complaints', value: openComplaints.length, icon: Megaphone, to: '/app/activity' },
          { label: 'Saved schemes', value: savedSchemeIds.length, icon: Bookmark, to: '/app/schemes' },
          { label: 'Service requests', value: serviceRequests.length, icon: ClipboardList, to: '/app/services' },
        ].map((item) => {
          const Icon = item.icon
          return (
            <div key={item.label} className="rounded-2xl border border-ink-900/10 bg-white p-4">
              <div className="flex items-center justify-between">
                <Icon className="h-4 w-4 text-emeraldteal-700" />
                <span className="text-2xl font-bold text-ink-900">{item.value}</span>
              </div>
              <p className="mt-2 text-xs font-medium text-ink-500">{item.label}</p>
            </div>
          )
        })}
      </div>

      <section>
        <div className="mb-3 flex items-end justify-between">
          <h2 className="text-base font-semibold text-ink-900">Recommended and saved benefits</h2>
          <Link to="/app/schemes" className="link-quiet text-xs font-semibold">
            View all
          </Link>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          {recommended.map(({ scheme, result }) => (
            <Link
              key={scheme.id}
              to={`/app/schemes/${scheme.id}`}
              className="rounded-2xl border border-ink-900/10 bg-white p-4 transition hover:border-forest-200 hover:shadow-soft"
            >
              <div className="flex items-start justify-between gap-2">
                <p className="text-sm font-semibold text-ink-900">{scheme.name}</p>
                {savedSchemeIds.includes(scheme.id) ? <Bookmark className="h-4 w-4 shrink-0 fill-forest-700 text-forest-700" /> : null}
              </div>
              <p className="mt-0.5 text-[11px] text-ink-500">{scheme.benefitAmount}</p>
              <div className="mt-2">
                <EligibilityBadge status={result.status} />
              </div>
            </Link>
          ))}
        </div>
      </section>

      <Tabs defaultValue="actions">
        <TabsList>
          <TabsTrigger value="actions">
            <ListChecks className="h-4 w-4" /> Tasks
            {pendingActions.length ? (
              <span className="rounded-full bg-forest-700 px-1.5 text-[10px] font-bold text-white">
                {pendingActions.length}
              </span>
            ) : null}
          </TabsTrigger>
          <TabsTrigger value="grievances">
            <Megaphone className="h-4 w-4" /> Complaints
            {openComplaints.length ? (
              <span className="rounded-full bg-forest-700 px-1.5 text-[10px] font-bold text-white">
                {openComplaints.length}
              </span>
            ) : null}
          </TabsTrigger>
          <TabsTrigger value="requests">
            <ShoppingBasket className="h-4 w-4" /> Service requests
          </TabsTrigger>
        </TabsList>

        <TabsContent value="actions" className="space-y-4">
          <div className="rounded-2xl border border-ink-900/10 bg-white p-4">
            <div className="flex flex-col gap-2 lg:flex-row">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
                <Input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search tasks and reminders"
                  className="pl-10"
                  aria-label="Search tasks"
                />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <Select
                  value={category}
                  onChange={(event) => setCategory(event.target.value as ActionCategory | 'all')}
                  aria-label="Task category"
                >
                  <option value="all">All categories</option>
                  {Object.entries(ACTION_CATEGORY_LABELS).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </Select>
                <Select
                  value={priority}
                  onChange={(event) => setPriority(event.target.value as Priority | 'all')}
                  aria-label="Task priority"
                >
                  <option value="all">Any priority</option>
                  <option value="high">High</option>
                  <option value="medium">Medium</option>
                  <option value="low">Low</option>
                </Select>
                <Select
                  value={status}
                  onChange={(event) => setStatus(event.target.value as ActionStatus | 'all')}
                  aria-label="Task status"
                >
                  <option value="all">Any status</option>
                  <option value="pending">Pending</option>
                  <option value="in-progress">In progress</option>
                  <option value="done">Done</option>
                </Select>
              </div>
            </div>
          </div>

          {pendingActions.length === 0 ? (
            <EmptyState
              icon={CheckCircle2}
              title="No open tasks match these filters"
              description="Clear the filters or check completed activities below."
              action={
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setQuery('')
                    setCategory('all')
                    setPriority('all')
                    setStatus('all')
                  }}
                >
                  Clear filters
                </Button>
              }
            />
          ) : (
            <ul className="space-y-2">
              {pendingActions.map((action) => {
                const overdue = action.dueDate && new Date(action.dueDate).getTime() < Date.now()
                return (
                  <li
                    key={action.id}
                    className="rounded-2xl border border-ink-900/10 bg-white p-4 shadow-soft"
                  >
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant="outline">{ACTION_CATEGORY_LABELS[action.category]}</Badge>
                          <Badge
                            variant={action.priority === 'high' ? 'danger' : action.priority === 'medium' ? 'warning' : 'muted'}
                          >
                            {action.priority}
                          </Badge>
                          {action.status === 'in-progress' ? <Badge variant="teal">In progress</Badge> : null}
                          {overdue ? <Badge variant="danger">Due date passed</Badge> : null}
                        </div>
                        <p className="mt-2 text-sm font-semibold text-ink-900">{action.title}</p>
                        <p className="mt-0.5 text-xs leading-relaxed text-ink-500">{action.description}</p>
                        {action.dueDate ? (
                          <p className="mt-1.5 flex items-center gap-1 text-[11px] text-ink-400">
                            <CalendarClock className="h-3 w-3" /> Due {formatDate(action.dueDate)}
                          </p>
                        ) : null}
                      </div>
                      <div className="flex shrink-0 flex-wrap gap-2">
                        <Button asChild variant="outline" size="sm">
                          <Link to={action.to}>Open</Link>
                        </Button>
                        <Button size="sm" onClick={() => handleComplete(action.id, action.title)}>
                          <Check /> Complete
                        </Button>
                        <Button
                          size="icon-sm"
                          variant="ghost"
                          onClick={() => handleDismiss(action.id, action.title)}
                          aria-label={`Dismiss ${action.title}`}
                        >
                          <X />
                        </Button>
                      </div>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}

          <section className="pt-2">
            <h3 className="mb-2 text-sm font-semibold text-ink-900">Completed activities</h3>
            {completedActions.length === 0 ? (
              <p className="text-xs text-ink-500">Completed tasks will appear here.</p>
            ) : (
              <ul className="divide-y divide-ink-900/5 rounded-2xl border border-ink-900/10 bg-white">
                {completedActions.map((action) => (
                  <li key={action.id} className="flex flex-wrap items-center justify-between gap-2 p-3.5">
                    <div>
                      <p className="text-sm text-ink-500 line-through">{action.title}</p>
                      <p className="text-[11px] text-ink-400">
                        {action.completedAt ? `Completed ${formatDateTime(action.completedAt)}` : 'Completed'}
                      </p>
                    </div>
                    <Button size="sm" variant="ghost" onClick={() => handleReopenAction(action.id)}>
                      <RotateCcw /> Reopen
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </TabsContent>

        <TabsContent value="grievances" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex gap-1.5">
              {(['all', 'open', 'resolved'] as const).map((value) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setGrievanceStatus(value)}
                  aria-pressed={grievanceStatus === value}
                  className={cn(
                    'min-h-9 rounded-full border px-3 text-xs font-semibold capitalize transition',
                    grievanceStatus === value
                      ? 'border-forest-700 bg-forest-700 text-white'
                      : 'border-ink-900/15 bg-white text-ink-600 hover:bg-paper',
                  )}
                >
                  {value}
                </button>
              ))}
            </div>
            <Button asChild size="sm">
              <Link to="/app/civic">
                <Megaphone /> Report new issue
              </Link>
            </Button>
          </div>

          {filteredGrievances.length === 0 ? (
            <EmptyState
              icon={Megaphone}
              title="No complaints in this view"
              description="Report a civic issue to start a tracked complaint with photo evidence."
              action={
                <Button asChild size="sm">
                  <Link to="/app/civic">Report an issue</Link>
                </Button>
              }
            />
          ) : (
            <ul className="space-y-3">
              {filteredGrievances.map((complaint) => {
                const isOpen = expanded === complaint.id
                return (
                  <li key={complaint.id} className="rounded-2xl border border-ink-900/10 bg-white shadow-soft">
                    <div className="flex flex-col gap-3 p-4 sm:flex-row">
                      {complaint.photoUrl ? (
                        <img
                          src={complaint.photoUrl}
                          alt={complaint.photoLabel ?? 'Complaint evidence'}
                          className="h-24 w-full rounded-xl object-cover sm:h-20 sm:w-28"
                        />
                      ) : null}
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm font-semibold text-ink-900">{complaint.title}</p>
                          <GrievanceStatusBadge status={complaint.status} />
                        </div>
                        <p className="mt-0.5 text-[11px] text-ink-500">
                          {complaint.reference} · {GRIEVANCE_CATEGORY_LABELS[complaint.category]}
                        </p>
                        <p className="mt-1 flex items-center gap-1 text-[11px] text-ink-500">
                          <MapPin className="h-3 w-3" /> {complaint.location.address}, {complaint.location.ward}
                        </p>
                        <p className="mt-1 text-[11px] text-ink-400">
                          Last update {formatDateTime(complaint.updatedAt)}
                        </p>
                      </div>
                      <div className="flex shrink-0 flex-wrap items-start gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setExpanded(isOpen ? null : complaint.id)}
                          aria-expanded={isOpen}
                        >
                          Timeline <ChevronDown className={cn('transition', isOpen && 'rotate-180')} />
                        </Button>
                        {complaint.status === 'resolved' ? (
                          <Button size="sm" variant="outline" onClick={() => setReopening(complaint)}>
                            <RotateCcw /> Reopen
                          </Button>
                        ) : complaint.status === 'in-progress' ? (
                          <Button size="sm" onClick={() => setResolving(complaint)}>
                            <CheckCircle2 /> Confirm fix
                          </Button>
                        ) : null}
                      </div>
                    </div>
                    {isOpen ? (
                      <div className="border-t border-ink-900/10 p-4">
                        <StatusTimeline status={complaint.status} timeline={complaint.timeline} />
                        <div className="mt-4 rounded-xl bg-paper p-3">
                          <p className="text-xs font-semibold text-ink-700">Complaint description</p>
                          <p className="mt-1 whitespace-pre-line text-xs leading-relaxed text-ink-600">
                            {complaint.description}
                          </p>
                        </div>
                        {complaint.officerNote ? (
                          <p className="mt-2 text-xs text-ink-600">
                            <span className="font-semibold text-ink-900">Officer note:</span>{' '}
                            {complaint.officerNote}
                          </p>
                        ) : null}
                      </div>
                    ) : null}
                  </li>
                )
              })}
            </ul>
          )}
        </TabsContent>

        <TabsContent value="requests" className="space-y-4">
          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardContent className="p-5">
                <h2 className="text-sm font-semibold text-ink-900">Service requests</h2>
                {serviceRequests.length === 0 ? (
                  <p className="mt-2 text-xs text-ink-500">No service requests yet.</p>
                ) : (
                  <ul className="mt-3 space-y-2">
                    {serviceRequests.map((request) => (
                      <li key={request.id} className="rounded-xl border border-ink-900/10 p-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="text-xs font-semibold text-ink-900">{request.reference}</p>
                          <ServiceStatusBadge status={request.status} />
                        </div>
                        <p className="mt-1 text-xs font-medium text-ink-800">{request.title}</p>
                        <p className="mt-0.5 text-[11px] text-ink-500">{request.details}</p>
                        <p className="mt-1 text-[11px] text-ink-400">{formatDateTime(request.createdAt)}</p>
                      </li>
                    ))}
                  </ul>
                )}
                <div className="mt-3 flex gap-2">
                  <Button asChild size="sm" variant="outline">
                    <Link to="/app/services?tab=ration">Ration services</Link>
                  </Button>
                  <Button asChild size="sm" variant="outline">
                    <Link to="/app/services?tab=lpg">LPG services</Link>
                  </Button>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-5">
                <h2 className="text-sm font-semibold text-ink-900">Upcoming reminders</h2>
                <ul className="mt-3 space-y-3">
                  {reminders.map((reminder) => {
                    const Icon = reminder.icon
                    return (
                      <li key={reminder.id} className="flex items-start gap-3">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-700">
                          <Icon className="h-4 w-4" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-semibold text-ink-900">{reminder.title}</p>
                          <p className="truncate text-[11px] text-ink-500">{reminder.detail}</p>
                          <p className="mt-0.5 flex items-center gap-1 text-[11px] text-ink-400">
                            <Clock className="h-3 w-3" /> {formatDate(reminder.date)}
                          </p>
                        </div>
                        <Link to={reminder.to} className="text-[11px] font-semibold text-forest-800 hover:underline">
                          Open
                        </Link>
                      </li>
                    )
                  })}
                </ul>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>

      <div className="flex flex-wrap gap-2">
        <Button asChild variant="outline" size="sm">
          <Link to="/app/documents">
            <FileCheck2 /> Pending documents <ArrowRight />
          </Link>
        </Button>
        <Button asChild variant="outline" size="sm">
          <Link to="/app/notifications">Notification centre</Link>
        </Button>
      </div>

      <ConfirmDialog
        open={Boolean(resolving)}
        onOpenChange={(open) => !open && setResolving(null)}
        title="Confirm the issue is fixed?"
        description="This closes the complaint and tells the ward desk that the fix worked. You can reopen it later."
        confirmLabel="Yes, confirm resolution"
        loading={working}
        onConfirm={() => void submitResolve()}
      />
      <ConfirmDialog
        open={Boolean(reopening)}
        onOpenChange={(open) => !open && setReopening(null)}
        title="Reopen this complaint?"
        description="The complaint returns to in progress so the ward team can inspect the issue again."
        confirmLabel="Reopen complaint"
        loading={working}
        onConfirm={() => void submitReopen()}
      />
    </div>
  )
}
