import { useTranslation } from 'react-i18next'
import { Badge } from '../ui/badge'
import { GRIEVANCE_STATUS_LABELS } from '../../mocks/grievances'
import type { DocumentStatus, EligibilityStatus, GrievanceStatus, ServiceRequestStatus } from '../../types'

export function EligibilityBadge({ status }: { status: EligibilityStatus }) {
  const { t } = useTranslation()
  if (status === 'eligible') return <Badge variant="success">{t('schemes.eligible')}</Badge>
  if (status === 'more-info') return <Badge variant="warning">{t('schemes.moreInfo')}</Badge>
  return <Badge variant="danger">{t('schemes.notMet')}</Badge>
}

export function GrievanceStatusBadge({ status }: { status: GrievanceStatus }) {
  const { t } = useTranslation()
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
  const label = t(`grievanceStatus.${status}`, { defaultValue: GRIEVANCE_STATUS_LABELS[status] })
  return <Badge variant={variant}>{label}</Badge>
}

export function DocumentStatusBadge({ status }: { status: DocumentStatus }) {
  const { t } = useTranslation()
  const variants: Record<DocumentStatus, 'success' | 'default' | 'warning' | 'danger'> = {
    verified: 'success',
    available: 'default',
    missing: 'warning',
    expired: 'danger',
  }
  return <Badge variant={variants[status]}>{t(`status.${status}`)}</Badge>
}

export function ServiceStatusBadge({ status }: { status: ServiceRequestStatus }) {
  const { t } = useTranslation()
  const variants: Record<
    ServiceRequestStatus,
    'success' | 'teal' | 'amber' | 'outline' | 'warning'
  > = {
    requested: 'amber',
    confirmed: 'teal',
    'out-for-delivery': 'teal',
    completed: 'success',
    open: 'warning',
    acknowledged: 'outline',
  }
  return <Badge variant={variants[status]}>{t(`serviceStatus.${status}`)}</Badge>
}
