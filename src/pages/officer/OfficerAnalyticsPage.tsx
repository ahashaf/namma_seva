import { useCallback } from 'react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { AlertTriangle, CheckCircle2, ClipboardList, Clock, TrendingUp } from 'lucide-react'
import { PageHeader } from '../../components/shared/PageHeader'
import { DemoNotice } from '../../components/shared/DemoBadge'
import { StatCard } from '../../components/shared/StatCard'
import { ErrorState } from '../../components/shared/ErrorState'
import { Skeleton } from '../../components/ui/skeleton'
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card'
import { Progress } from '../../components/ui/progress'
import { useAppStore } from '../../store/useAppStore'
import { useAsyncData } from '../../hooks/useAsyncData'
import { getOfficerStats } from '../../services/grievances.service'
import { GRIEVANCE_CATEGORY_LABELS, GRIEVANCE_STATUS_LABELS } from '../../mocks/grievances'

const CATEGORY_COLORS = ['#064E3B', '#0D9488', '#D97706', '#64748B']
const STATUS_COLORS = ['#94A3B8', '#D97706', '#0D9488', '#059669', '#064E3B']

export function OfficerAnalyticsPage() {
  const grievances = useAppStore((state) => state.grievances)
  const loader = useCallback(() => getOfficerStats(grievances), [grievances])
  const { data: stats, loading, error, reload } = useAsyncData(loader, [loader])

  const resolutionRate = stats && stats.total > 0 ? Math.round((stats.resolved / stats.total) * 100) : 0

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Officer analytics"
        title="Complaint and resolution trends"
        description="Basic operational reporting for the demo ward. Useful for checking queue balance and category load."
        actions={<span className="rounded-full bg-white px-3 py-1 text-xs font-medium text-ink-500">Local demo data</span>}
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
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Total complaints" value={stats.total} icon={ClipboardList} hint="All demo records" />
            <StatCard label="Open" value={stats.open} icon={AlertTriangle} tone="amber" hint="Not yet resolved" />
            <StatCard label="Resolution rate" value={`${resolutionRate}%`} icon={CheckCircle2} tone="green" hint={`${stats.resolved} resolved`} />
            <StatCard label="Avg. resolution time" value={`${stats.avgResolutionDays} days`} icon={Clock} tone="teal" hint="Creation to resolved" />
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <TrendingUp className="h-4 w-4 text-forest-700" /> Submitted vs resolved (demo week)
                </CardTitle>
              </CardHeader>
              <CardContent className="h-[300px]">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={stats.resolutionTrend} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" vertical={false} />
                    <XAxis dataKey="day" tick={{ fontSize: 11, fill: '#5B6B65' }} axisLine={false} tickLine={false} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#5B6B65' }} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={{ borderRadius: 12, borderColor: '#E5E7EB', fontSize: 12 }} />
                    <Legend wrapperStyle={{ fontSize: 11 }} iconSize={8} />
                    <Line type="monotone" dataKey="submitted" name="Submitted" stroke="#D97706" strokeWidth={2} dot={{ r: 3 }} />
                    <Line type="monotone" dataKey="resolved" name="Resolved" stroke="#0D9488" strokeWidth={2} dot={{ r: 3 }} />
                  </LineChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Complaints by category</CardTitle>
              </CardHeader>
              <CardContent className="h-[300px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={stats.byCategory.map((item) => ({
                      name: GRIEVANCE_CATEGORY_LABELS[item.category],
                      count: item.count,
                    }))}
                    layout="vertical"
                    margin={{ top: 4, right: 16, left: 8, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" horizontal={false} />
                    <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#5B6B65' }} axisLine={false} tickLine={false} />
                    <YAxis
                      type="category"
                      dataKey="name"
                      width={120}
                      tick={{ fontSize: 10, fill: '#5B6B65' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip contentStyle={{ borderRadius: 12, borderColor: '#E5E7EB', fontSize: 12 }} />
                    <Bar dataKey="count" name="Complaints" radius={[0, 6, 6, 0]}>
                      {stats.byCategory.map((item, index) => (
                        <Cell key={item.category} fill={CATEGORY_COLORS[index % CATEGORY_COLORS.length]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-4 lg:grid-cols-[0.8fr_1.2fr]">
            <Card>
              <CardHeader>
                <CardTitle>Status mix</CardTitle>
              </CardHeader>
              <CardContent className="h-[280px]">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={stats.byStatus.map((item) => ({
                        name: GRIEVANCE_STATUS_LABELS[item.status],
                        value: item.count,
                      }))}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={50}
                      outerRadius={84}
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
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Category load and share</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-4">
                  {stats.byCategory.map((item) => {
                    const share = stats.total ? Math.round((item.count / stats.total) * 100) : 0
                    return (
                      <li key={item.category}>
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium text-ink-700">{GRIEVANCE_CATEGORY_LABELS[item.category]}</span>
                          <span className="text-ink-500">
                            {item.count} complaint{item.count === 1 ? '' : 's'} · {share}%
                          </span>
                        </div>
                        <Progress value={share} className="mt-1.5 h-1.5" />
                      </li>
                    )
                  })}
                </ul>
                <div className="mt-5 rounded-xl bg-paper p-3 text-[11px] leading-relaxed text-ink-500">
                  Analytics are computed from the same shared dataset used by the citizen app. They reset
                  with the demo data.
                </div>
              </CardContent>
            </Card>
          </div>
        </>
      )}

      <DemoNotice>
        These charts are illustrative. They are not official municipal performance metrics and do not
        represent real service-level agreements.
      </DemoNotice>
    </div>
  )
}
