import { useCallback } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  ClipboardList,
  Clock,
  TrendingUp,
} from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { PageHeader } from '../../components/shared/PageHeader'
import { DemoNotice } from '../../components/shared/DemoBadge'
import { StatCard } from '../../components/shared/StatCard'
import { GrievanceStatusBadge } from '../../components/shared/StatusBadge'
import { ErrorState } from '../../components/shared/ErrorState'
import { Skeleton } from '../../components/ui/skeleton'
import { Button } from '../../components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card'
import { useAppStore } from '../../store/useAppStore'
import { useAsyncData } from '../../hooks/useAsyncData'
import { getOfficerStats } from '../../services/grievances.service'
import { GRIEVANCE_CATEGORY_LABELS, GRIEVANCE_STATUS_LABELS } from '../../mocks/grievances'
import { relativeTime } from '../../lib/utils'

const CATEGORY_COLORS = ['#064E3B', '#0D9488', '#D97706', '#64748B']
const STATUS_COLORS = ['#94A3B8', '#D97706', '#0D9488', '#059669', '#064E3B']

export function OfficerOverviewPage() {
  const grievances = useAppStore((state) => state.grievances)
  const loader = useCallback(() => getOfficerStats(grievances), [grievances])
  const { data: stats, loading, error, reload } = useAsyncData(loader, [loader])

  const queue = grievances
    .filter((item) => item.status !== 'resolved')
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
    .slice(0, 5)

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Officer console"
        title="Ward overview"
        description="A live view of citizen complaints in the shared demo dataset. Status changes reach the citizen timeline immediately."
        actions={
          <Button asChild size="sm">
            <Link to="/officer/queue">
              <ClipboardList /> Open complaint queue
            </Link>
          </Button>
        }
      />

      {error ? (
        <ErrorState description={error} onRetry={reload} />
      ) : loading || !stats ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-28" />
          ))}
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard label="Open complaints" value={stats.open} icon={ClipboardList} tone="amber" hint={`${stats.total} total in the demo`} />
          <StatCard label="High priority" value={stats.highPriority} icon={AlertTriangle} tone="red" hint="Open and high priority" />
          <StatCard label="Resolved" value={stats.resolved} icon={CheckCircle2} tone="green" hint="Confirmed or closed by officer" />
          <StatCard label="Avg. resolution" value={`${stats.avgResolutionDays} days`} icon={Clock} tone="teal" hint="From submission to resolved" />
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <CardTitle>Live queue</CardTitle>
              <Link to="/officer/queue" className="link-quiet text-xs font-semibold">
                View all
              </Link>
            </div>
          </CardHeader>
          <CardContent className="space-y-2">
            {queue.length === 0 ? (
              <p className="py-6 text-center text-sm text-ink-500">No open complaints. The queue is clear.</p>
            ) : (
              queue.map((complaint) => (
                <Link
                  key={complaint.id}
                  to={`/officer/queue/${complaint.id}`}
                  className="flex items-center gap-3 rounded-xl border border-ink-900/10 p-3 transition hover:border-forest-200 hover:bg-paper"
                >
                  {complaint.photoUrl ? (
                    <img
                      src={complaint.photoUrl}
                      alt=""
                      className="h-12 w-14 shrink-0 rounded-lg object-cover"
                    />
                  ) : null}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="truncate text-sm font-medium text-ink-900">{complaint.title}</p>
                      {complaint.priority === 'high' ? <span className="h-1.5 w-1.5 rounded-full bg-red-600" /> : null}
                    </div>
                    <p className="text-[11px] text-ink-500">
                      {complaint.reference} · {GRIEVANCE_CATEGORY_LABELS[complaint.category]} · {complaint.location.ward}
                    </p>
                    <p className="text-[11px] text-ink-400">Updated {relativeTime(complaint.updatedAt)}</p>
                  </div>
                  <GrievanceStatusBadge status={complaint.status} />
                  <ArrowRight className="h-4 w-4 shrink-0 text-ink-400" />
                </Link>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-forest-700" /> Complaints by category
            </CardTitle>
          </CardHeader>
          <CardContent className="h-[260px]">
            {stats ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={stats.byCategory.map((item) => ({
                    name: GRIEVANCE_CATEGORY_LABELS[item.category].split(' ')[0],
                    count: item.count,
                  }))}
                  margin={{ top: 4, right: 4, left: -22, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#5B6B65' }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#5B6B65' }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{ borderRadius: 12, borderColor: '#E5E7EB', fontSize: 12 }}
                    cursor={{ fill: 'rgba(6,78,59,0.04)' }}
                  />
                  <Bar dataKey="count" name="Complaints" radius={[6, 6, 0, 0]} fill="#0D9488" />
                </BarChart>
              </ResponsiveContainer>
            ) : null}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-[0.8fr_1.2fr]">
        <Card>
          <CardHeader>
            <CardTitle>Status distribution</CardTitle>
          </CardHeader>
          <CardContent className="h-[250px]">
            {stats ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={stats.byStatus.map((item) => ({
                      name: GRIEVANCE_STATUS_LABELS[item.status],
                      value: item.count,
                    }))}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={46}
                    outerRadius={76}
                    paddingAngle={2}
                  >
                    {stats.byStatus.map((item, index) => (
                      <Cell key={item.status} fill={STATUS_COLORS[index % STATUS_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={{ borderRadius: 12, borderColor: '#E5E7EB', fontSize: 12 }} />
                  <Legend wrapperStyle={{ fontSize: 11 }} iconSize={8} />
                </PieChart>
              </ResponsiveContainer>
            ) : null}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-forest-700" /> This week at a glance
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid gap-3 sm:grid-cols-2">
              {stats
                ? stats.byCategory.map((item, index) => (
                    <div key={item.category} className="rounded-xl border border-ink-900/10 p-3">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-ink-600">{GRIEVANCE_CATEGORY_LABELS[item.category]}</span>
                        <span className="font-semibold text-ink-900">{item.count}</span>
                      </div>
                      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-ink-900/5">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${stats.total ? (item.count / stats.total) * 100 : 0}%`,
                            backgroundColor: CATEGORY_COLORS[index % CATEGORY_COLORS.length],
                          }}
                        />
                      </div>
                    </div>
                  ))
                : null}
            </div>
            <Button asChild variant="outline" size="sm" className="mt-4">
              <Link to="/officer/analytics">
                Detailed analytics <ArrowRight />
              </Link>
            </Button>
          </CardContent>
        </Card>
      </div>

      <DemoNotice>
        Officer console figures are computed from local demo data. No real municipal complaint system,
        GIS database or department API is connected.
      </DemoNotice>
    </div>
  )
}
