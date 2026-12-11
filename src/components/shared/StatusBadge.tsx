import { Badge } from '../ui/badge'
import { GRIEVANCE_STATUS_LABELS } from '../../mocks/grievances'
import type { DocumentStatus, EligibilityStatus, GrievanceStatus, ServiceRequestStatus } from '../../types'

export function EligibilityBadge({ status }: { status: EligibilityStatus }) {
  if (status === 'eligible')
    return <Badge variant="success">Potentially eligible</Badge>
  if (status === 'more-info')
    return <Badge variant="warning">More information required</Badge>
  return <Badge variant="danger">Criteria not met</Badge>
}

export function GrievanceStatusBadge({ status }: { status: GrievanceStatus }) {
  const variant =
    status === 'resolved'
      ? 'success'
      : status === 'in-progress'
        ? 'teal'
        : status === 'assigned'
          ? 'amber'
          : status === 'under-review'
            ? 'warning'
            : 'outline'
  return <Badge variant={variant}>{GRIEVANCE_STATUS_LABELS[status]}</Badge>
}

export function DocumentStatusBadge({ status }: { status: DocumentStatus }) {
  const copy: Record<DocumentStatus, { label: string; variant: 'success' | 'default' | 'warning' | 'danger' }> = {
    verified: { label: 'Verified (demo)', variant: 'success' },
    available: { label: 'Available', variant: 'default' },
    missing: { label: 'Not added', variant: 'warning' },
    expired: { label: 'Expired', variant: 'danger' },
  }
  const item = copy[status]
  return <Badge variant={item.variant}>{item.label}</Badge>
}

export function ServiceStatusBadge({ status }: { status: ServiceRequestStatus }) {
  const copy: Record<ServiceRequestStatus, { label: string; variant: 'success' | 'teal' | 'amber' | 'outline' | 'warning' }> = {
    requested: { label: 'Requested', variant: 'amber' },
    confirmed: { label: 'Confirmed', variant: 'teal' },
    'out-for-delivery': { label: 'Out for delivery', variant: 'teal' },
    completed: { label: 'Completed', variant: 'success' },
    open: { label: 'Open', variant: 'warning' },
    acknowledged: { label: 'Acknowledged', variant: 'outline' },
  }
  const item = copy[status]
  return <Badge variant={item.variant}>{item.label}</Badge>
}
