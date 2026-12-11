import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { toast } from 'sonner'
import {
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  Copy,
  Loader2,
  MapPin,
  ShieldAlert,
  Sparkles,
  UserRound,
} from 'lucide-react'
import { PageHeader } from '../../components/shared/PageHeader'
import { DemoNotice } from '../../components/shared/DemoBadge'
import { GrievanceStatusBadge } from '../../components/shared/StatusBadge'
import { StatusTimeline } from '../../components/shared/Timeline'
import { ErrorState } from '../../components/shared/ErrorState'
import { ConfirmDialog } from '../../components/shared/ConfirmDialog'
import { Button } from '../../components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card'
import { Badge } from '../../components/ui/badge'
import { Label } from '../../components/ui/label'
import { Select } from '../../components/ui/select'
import { Textarea } from '../../components/ui/input'
import { Alert, AlertDescription, AlertTitle } from '../../components/ui/alert'
import { Separator } from '../../components/ui/separator'
import { useAppStore } from '../../store/useAppStore'
import { GRIEVANCE_CATEGORY_LABELS, GRIEVANCE_STATUS_LABELS, GRIEVANCE_STATUS_ORDER } from '../../mocks/grievances'
import { formatDateTime, relativeTime } from '../../lib/utils'
import type { GrievanceStatus, Priority } from '../../types'

const OFFICERS = ['Unassigned', 'R. Anbarasan', 'S. Priya', 'M. Selvakumar', 'K. Dhanalakshmi']

export function OfficerComplaintPage() {
  const { grievanceId = '' } = useParams()
  const grievance = useAppStore((state) => state.grievances.find((item) => item.id === grievanceId))
  const allGrievances = useAppStore((state) => state.grievances)
  const updateGrievanceStatus = useAppStore((state) => state.updateGrievanceStatus)

  const [status, setStatus] = useState<GrievanceStatus>(grievance?.status ?? 'under-review')
  const [priority, setPriority] = useState<Priority>(grievance?.priority ?? 'medium')
  const [assignedTo, setAssignedTo] = useState(grievance?.assignedTo ?? 'Unassigned')
  const [note, setNote] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [confirmResolve, setConfirmResolve] = useState(false)

  if (!grievance) {
    return (
      <div className="space-y-4">
        <Button asChild variant="ghost" size="sm">
          <Link to="/officer/queue">
            <ArrowLeft /> Back to queue
          </Link>
        </Button>
        <ErrorState
          title="Complaint not found"
          description="This demo complaint does not exist. It may have been removed by a data reset."
        />
      </div>
    )
  }

  const duplicates = allGrievances.filter(
    (item) =>
      item.id !== grievance.id &&
      item.category === grievance.category &&
      item.location.ward.toLowerCase() === grievance.location.ward.toLowerCase(),
  )

  const apply = async () => {
    setSaving(true)
    await updateGrievanceStatus(
      grievance.id,
      {
        status,
        note: note.trim() || `Status set to ${GRIEVANCE_STATUS_LABELS[status]} with ${priority} priority.`,
        priority,
        assignedTo,
      },
      'A. Prakash (demo officer)',
    )
    setSaving(false)
    setNote('')
    setConfirmResolve(false)
    toast.success('Complaint updated', {
      description: `${grievance.reference} is now ${GRIEVANCE_STATUS_LABELS[status]}. The citizen timeline updated.`,
    })
  }

  const submit = () => {
    if (status === 'resolved' && note.trim().length < 5) {
      setError('Add a short resolution note before marking the complaint resolved.')
      return
    }
    setError(null)
    if (status === 'resolved') {
      setConfirmResolve(true)
      return
    }
    void apply()
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button asChild variant="ghost" size="sm">
          <Link to="/officer/queue">
            <ArrowLeft /> Back to queue
          </Link>
        </Button>
        <div className="flex flex-wrap items-center gap-2">
          <GrievanceStatusBadge status={grievance.status} />
          <Badge variant={grievance.priority === 'high' ? 'danger' : 'warning'}>
            {grievance.priority} priority
          </Badge>
          <Badge variant="outline">{grievance.reference}</Badge>
        </div>
      </div>

      <PageHeader
        eyebrow={`${GRIEVANCE_CATEGORY_LABELS[grievance.category]} · ${grievance.location.ward}`}
        title={grievance.title}
        description={`Submitted ${formatDateTime(grievance.createdAt)} by ${grievance.citizenName} (demo citizen). Last update ${relativeTime(
          grievance.updatedAt,
        )}.`}
      />

      {duplicates.length ? (
        <Alert variant="warning">
          <Copy className="h-4 w-4 shrink-0" />
          <div>
            <AlertTitle>Possible duplicate complaints in this ward</AlertTitle>
            <AlertDescription>
              {duplicates.map((item) => item.reference).join(', ')} — same category and ward. Review both
              before assigning field work.
            </AlertDescription>
          </div>
        </Alert>
      ) : null}

      <div className="grid gap-5 lg:grid-cols-[1.5fr_0.85fr]">
        <div className="space-y-5">
          <Card>
            <CardHeader>
              <CardTitle>Photo evidence</CardTitle>
            </CardHeader>
            <CardContent>
              {grievance.photoUrl ? (
                <>
                  <img
                    src={grievance.photoUrl}
                    alt={grievance.photoLabel ?? 'Complaint evidence'}
                    className="max-h-[380px] w-full rounded-xl object-cover"
                  />
                  <p className="mt-2 text-xs text-ink-500">{grievance.photoLabel}</p>
                </>
              ) : (
                <p className="rounded-xl bg-paper p-6 text-center text-sm text-ink-500">
                  No photo was attached to this demo complaint.
                </p>
              )}
              <p className="mt-2 flex items-start gap-1.5 text-[11px] leading-relaxed text-ink-400">
                <ShieldAlert className="mt-0.5 h-3 w-3 shrink-0" />
                The image identifies visible conditions only. Authenticity, capture time and exact
                location are not verified.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-amber-600" /> AI-generated summary
                </CardTitle>
                <Badge variant="amber">Mock vision</Badge>
              </div>
            </CardHeader>
            <CardContent>
              <p className="text-sm leading-relaxed text-ink-700">{grievance.aiAnalysis.summary}</p>
              <div className="mt-4 grid gap-3 sm:grid-cols-3">
                <div className="rounded-xl bg-paper p-3">
                  <p className="text-[11px] text-ink-500">Detected condition</p>
                  <p className="mt-0.5 text-xs font-medium text-ink-900">{grievance.aiAnalysis.detectedCondition}</p>
                </div>
                <div className="rounded-xl bg-paper p-3">
                  <p className="text-[11px] text-ink-500">Confidence</p>
                  <p className="mt-0.5 text-xs font-medium text-ink-900">
                    {Math.round(grievance.aiAnalysis.confidence * 100)}%
                  </p>
                </div>
                <div className="rounded-xl bg-paper p-3">
                  <p className="text-[11px] text-ink-500">Suggested severity</p>
                  <p className="mt-0.5 text-xs font-medium capitalize text-ink-900">{grievance.aiAnalysis.severity}</p>
                </div>
              </div>
              <div className="mt-3 rounded-xl border border-emeraldteal-200 bg-emeraldteal-50 p-3 text-xs text-emeraldteal-900">
                <p className="font-semibold">Suggested department</p>
                <p className="mt-0.5">{grievance.aiAnalysis.suggestedDepartment}</p>
              </div>
              {grievance.aiAnalysis.duplicateOf ? (
                <p className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-amber-50 px-2.5 py-1.5 text-[11px] font-medium text-amber-900">
                  <Copy className="h-3 w-3" /> AI flagged a possible duplicate of {grievance.aiAnalysis.duplicateOf}
                </p>
              ) : null}
              <p className="mt-3 text-[11px] leading-relaxed text-ink-400">{grievance.aiAnalysis.limitations}</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Citizen complaint</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="whitespace-pre-line text-sm leading-relaxed text-ink-700">{grievance.description}</p>
              <Separator className="my-4" />
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-ink-400">
                    <UserRound className="h-3.5 w-3.5" /> Submitted by
                  </p>
                  <p className="mt-1 text-sm font-medium text-ink-900">{grievance.citizenName}</p>
                  <p className="text-[11px] text-ink-500">Demo citizen record · no contact data collected</p>
                </div>
                <div>
                  <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-ink-400">
                    <MapPin className="h-3.5 w-3.5" /> Location
                  </p>
                  <p className="mt-1 text-sm font-medium text-ink-900">{grievance.location.address}</p>
                  <p className="text-[11px] text-ink-500">
                    {grievance.location.ward}, {grievance.location.city}, {grievance.location.district}
                  </p>
                  <p className="text-[11px] text-ink-400">
                    Demo coordinates {grievance.location.lat.toFixed(4)}, {grievance.location.lng.toFixed(4)}
                  </p>
                </div>
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <Badge variant="outline">Department: {grievance.department}</Badge>
                <Badge variant="muted">Assigned: {grievance.assignedTo}</Badge>
                <Badge variant="muted">
                  <CalendarDays className="h-3 w-3" /> {formatDateTime(grievance.createdAt)}
                </Badge>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Status timeline and audit trail</CardTitle>
            </CardHeader>
            <CardContent>
              <StatusTimeline status={grievance.status} timeline={grievance.timeline} />
            </CardContent>
          </Card>
        </div>

        <aside className="space-y-5">
          <Card>
            <CardHeader>
              <CardTitle>Update complaint</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label htmlFor="officer-status">Status</Label>
                <Select
                  id="officer-status"
                  className="mt-1.5"
                  value={status}
                  onChange={(event) => setStatus(event.target.value as GrievanceStatus)}
                >
                  {GRIEVANCE_STATUS_ORDER.map((value) => (
                    <option key={value} value={value}>
                      {GRIEVANCE_STATUS_LABELS[value]}
                    </option>
                  ))}
                </Select>
                <p className="mt-1 text-[11px] text-ink-400">
                  Resolved complaints can be reopened by the citizen.
                </p>
              </div>
              <div>
                <Label htmlFor="officer-priority">Priority</Label>
                <Select
                  id="officer-priority"
                  className="mt-1.5"
                  value={priority}
                  onChange={(event) => setPriority(event.target.value as Priority)}
                >
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                </Select>
              </div>
              <div>
                <Label htmlFor="officer-assignee">Assign to</Label>
                <Select
                  id="officer-assignee"
                  className="mt-1.5"
                  value={assignedTo}
                  onChange={(event) => setAssignedTo(event.target.value)}
                >
                  {OFFICERS.map((officer) => (
                    <option key={officer} value={officer}>
                      {officer}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <Label htmlFor="officer-note">Status note</Label>
                <Textarea
                  id="officer-note"
                  className="mt-1.5 min-h-[96px]"
                  value={note}
                  onChange={(event) => setNote(event.target.value)}
                  placeholder="e.g. Inspection done; road crew assigned for tomorrow morning."
                  aria-invalid={Boolean(error)}
                />
                {error ? <p className="mt-1 text-xs text-red-700">{error}</p> : null}
                <p className="mt-1 text-[11px] text-ink-400">
                  The note is added to the citizen's visible timeline. Do not include personal data.
                </p>
              </div>
              <Button className="w-full" onClick={submit} disabled={saving}>
                {saving ? <Loader2 className="animate-spin" /> : <CheckCircle2 />}
                {saving ? 'Updating…' : 'Save status update'}
              </Button>
              {status === 'resolved' ? (
                <Alert variant="warning">
                  <ShieldAlert className="h-4 w-4 shrink-0" />
                  <AlertDescription>
                    Marking resolved closes the case. The citizen can confirm the fix or reopen it.
                  </AlertDescription>
                </Alert>
              ) : null}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Department routing</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-xs text-ink-500">Suggested department</span>
                <span className="text-xs font-medium text-ink-900">{grievance.department}</span>
              </div>
              <Separator />
              <div className="flex items-center justify-between">
                <span className="text-xs text-ink-500">AI suggestion</span>
                <span className="max-w-[60%] text-right text-[11px] font-medium text-ink-900">
                  {grievance.aiAnalysis.suggestedDepartment}
                </span>
              </div>
              <p className="rounded-lg bg-paper p-2.5 text-[11px] leading-relaxed text-ink-500">
                Routing suggestions are illustrative. Confirm the responsible department using local
                ward rules.
              </p>
            </CardContent>
          </Card>

          <DemoNotice>
            Officer actions here update the shared demo store only. Nothing is sent to a real municipal
            system or to the citizen's phone.
          </DemoNotice>
        </aside>
      </div>

      <ConfirmDialog
        open={confirmResolve}
        onOpenChange={setConfirmResolve}
        title="Mark this complaint resolved?"
        description="This adds a resolved entry to the shared timeline and lets the citizen confirm or reopen the complaint."
        confirmLabel="Mark resolved"
        loading={saving}
        onConfirm={() => void apply()}
      />
    </div>
  )
}
