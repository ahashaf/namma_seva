import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import {
  Bell,
  BellOff,
  CheckCheck,
  ChevronRight,
  FileText,
  Flame,
  Info,
  Landmark,
  Megaphone,
  Settings,
} from 'lucide-react'
import { PageHeader } from '../components/shared/PageHeader'
import { EmptyState } from '../components/shared/EmptyState'
import { Button } from '../components/ui/button'
import { Badge } from '../components/ui/badge'
import { useAppStore } from '../store/useAppStore'
import { cn, relativeTime } from '../lib/utils'
import type { NotificationCategory } from '../types'

const CATEGORY_META: Record<NotificationCategory, { icon: typeof Bell; tone: string }> = {
  scheme: { icon: Landmark, tone: 'bg-forest-50 text-forest-700' },
  document: { icon: FileText, tone: 'bg-emeraldteal-50 text-emeraldteal-800' },
  service: { icon: Flame, tone: 'bg-amber-50 text-amber-800' },
  grievance: { icon: Megaphone, tone: 'bg-red-50 text-red-700' },
  system: { icon: Info, tone: 'bg-ink-900/5 text-ink-600' },
}

export function NotificationsPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const notifications = useAppStore((state) => state.notifications)
  const markNotificationRead = useAppStore((state) => state.markNotificationRead)
  const markAllNotificationsRead = useAppStore((state) => state.markAllNotificationsRead)
  const notificationPrefs = useAppStore((state) => state.citizen.notificationPrefs)
  const [filter, setFilter] = useState<NotificationCategory | 'all'>('all')
  const [unreadOnly, setUnreadOnly] = useState(false)

  const unread = notifications.filter((item) => !item.read).length

  const filtered = useMemo(
    () =>
      notifications.filter(
        (item) => (filter === 'all' || item.category === filter) && (!unreadOnly || !item.read),
      ),
    [notifications, filter, unreadOnly],
  )

  const openNotification = (id: string, to?: string) => {
    markNotificationRead(id)
    if (to) navigate(to)
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow={t('notifications.eyebrow')}
        title={t('notifications.title')}
        description={t('notifications.description')}
        actions={
          <>
            <Badge variant={unread ? 'amber' : 'muted'}>
              {t('notifications.unread', { count: unread })}
            </Badge>
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                markAllNotificationsRead()
                toast.success(t('notifications.markedAll'))
              }}
              disabled={!unread}
            >
              <CheckCheck /> {t('notifications.markAll')}
            </Button>
          </>
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setFilter('all')}
            aria-pressed={filter === 'all'}
            className={cn(
              'min-h-9 rounded-full border px-3 text-xs font-semibold transition',
              filter === 'all'
                ? 'border-forest-700 bg-forest-700 text-white'
                : 'border-ink-900/15 bg-white text-ink-600 hover:bg-paper',
            )}
          >
            {t('notifications.all')}
          </button>
          {(Object.keys(CATEGORY_META) as NotificationCategory[]).map((category) => (
            <button
              key={category}
              type="button"
              onClick={() => setFilter(category)}
              aria-pressed={filter === category}
              className={cn(
                'min-h-9 rounded-full border px-3 text-xs font-semibold transition',
                filter === category
                  ? 'border-forest-700 bg-forest-700 text-white'
                  : 'border-ink-900/15 bg-white text-ink-600 hover:bg-paper',
              )}
            >
              {t(`notifications.categories.${category}`)}
            </button>
          ))}
        </div>
        <Button
          variant={unreadOnly ? 'secondary' : 'outline'}
          size="sm"
          onClick={() => setUnreadOnly((value) => !value)}
          aria-pressed={unreadOnly}
        >
          {unreadOnly ? <Bell /> : <BellOff />} {t('notifications.unreadOnly')}
        </Button>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={BellOff}
          title={unreadOnly ? t('notifications.noneUnread') : t('notifications.noneCategory')}
          description={t('notifications.emptyBody')}
          action={
            <Button asChild size="sm" variant="outline">
              <Link to="/app/profile">
                <Settings /> {t('notifications.settings')}
              </Link>
            </Button>
          }
        />
      ) : (
        <ul className="space-y-2">
          {filtered.map((notification) => {
            const meta = CATEGORY_META[notification.category]
            const Icon = meta.icon
            return (
              <li
                key={notification.id}
                className={cn(
                  'rounded-2xl border bg-white p-4 transition hover:border-forest-200',
                  notification.read ? 'border-ink-900/10' : 'border-forest-200 shadow-soft',
                )}
              >
                <div className="flex items-start gap-3">
                  <span className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-xl', meta.tone)}>
                    <Icon className="h-4 w-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className={cn('text-sm', notification.read ? 'font-medium text-ink-800' : 'font-semibold text-ink-900')}>
                        {notification.title}
                      </p>
                      {!notification.read ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                          <span className="h-1.5 w-1.5 rounded-full bg-amber-600" /> {t('notifications.new')}
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-0.5 text-sm leading-relaxed text-ink-500">{notification.body}</p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px] text-ink-400">
                      <span>{t(`notifications.categories.${notification.category}`)}</span>
                      <span aria-hidden="true">·</span>
                      <span>{relativeTime(notification.createdAt)}</span>
                      {!notification.read ? (
                        <>
                          <span aria-hidden="true">·</span>
                          <button
                            type="button"
                            className="font-medium text-forest-800 hover:underline"
                            onClick={() => markNotificationRead(notification.id)}
                          >
                            {t('notifications.markRead')}
                          </button>
                        </>
                      ) : null}
                    </div>
                  </div>
                  {notification.to ? (
                    <button
                      type="button"
                      onClick={() => openNotification(notification.id, notification.to)}
                      className="flex min-h-9 shrink-0 items-center gap-1 rounded-lg border border-ink-900/10 px-2.5 text-xs font-semibold text-ink-700 transition hover:bg-paper"
                    >
                      {t('notifications.open')} <ChevronRight className="h-3.5 w-3.5" />
                    </button>
                  ) : null}
                </div>
              </li>
            )
          })}
        </ul>
      )}

      <div className="rounded-2xl border border-ink-900/10 bg-white p-4">
        <p className="text-sm font-semibold text-ink-900">{t('notifications.reminderPrefs')}</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {Object.entries(notificationPrefs).map(([key, enabled]) => (
            <Badge key={key} variant={enabled ? 'default' : 'muted'}>
              {key}: {enabled ? t('notifications.on') : t('notifications.off')}
            </Badge>
          ))}
          <Button asChild size="sm" variant="ghost">
            <Link to="/app/profile">{t('notifications.change')} <ChevronRight /></Link>
          </Button>
        </div>
      </div>
    </div>
  )
}
