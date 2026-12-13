import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  Bell,
  FileCheck2,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Megaphone,
  Search,
  Sparkles,
  Store,
  UserRound,
} from 'lucide-react'
import { Logo } from '../shared/Logo'
import { LanguageToggle } from '../shared/LanguageToggle'
import { Avatar, AvatarFallback } from '../ui/avatar'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '../ui/dropdown-menu'
import { useAppStore } from '../../store/useAppStore'
import { useAuthStore } from '../../store/useAuthStore'
import { useLogout } from '../../auth/useLogout'
import { cn, initials } from '../../lib/utils'

const primaryNav = [
  { to: '/app/dashboard', key: 'home', icon: LayoutDashboard },
  { to: '/app/assistant', key: 'assistant', icon: Sparkles },
  { to: '/app/schemes', key: 'schemes', icon: Search },
  { to: '/app/documents', key: 'documents', icon: FileCheck2 },
  { to: '/app/civic', key: 'civic', icon: Megaphone },
]

const secondaryNav = [
  { to: '/app/services', key: 'services', icon: Store },
  { to: '/app/activity', key: 'activity', icon: ListChecks },
  { to: '/app/notifications', key: 'notifications', icon: Bell },
  { to: '/app/profile', key: 'profile', icon: UserRound },
]

const mobileNav = [
  { to: '/app/dashboard', key: 'home', icon: LayoutDashboard },
  { to: '/app/assistant', key: 'assistant', icon: Sparkles },
  { to: '/app/services', key: 'services', icon: Store },
  { to: '/app/activity', key: 'activity', icon: ListChecks },
  { to: '/app/profile', key: 'profile', icon: UserRound },
]

export function CitizenLayout() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const logout = useLogout()
  const citizen = useAppStore((state) => state.citizen)
  const notifications = useAppStore((state) => state.notifications)
  const session = useAuthStore((state) => state.session)
  const unread = notifications.filter((item) => !item.read).length
  const displayName = citizen.name || session?.user.name || t('common.citizen')

  return (
    <div className="min-h-screen bg-paper">
      <a
        href="#app-main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-forest-700 focus:px-4 focus:py-2 focus:text-white"
      >
        {t('layout.skipToContent')}
      </a>

      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[264px] flex-col border-r border-ink-900/10 bg-white lg:flex">
        <div className="flex h-16 items-center border-b border-ink-900/10 px-5">
          <Logo to="/app/dashboard" />
        </div>
        <nav aria-label={t('layout.citizenNav')} className="flex-1 overflow-y-auto px-3 py-4 scrollbar-thin">
          <SidebarGroup label={t('layout.yourSpace')}>
            {primaryNav.map((item) => (
              <SidebarLink key={item.to} to={item.to} icon={item.icon} label={t(`nav.${item.key}`)} />
            ))}
          </SidebarGroup>
          <SidebarGroup label={t('layout.manage')} className="mt-5">
            {secondaryNav.map((item) => (
              <SidebarLink
                key={item.to}
                to={item.to}
                icon={item.icon}
                label={t(`nav.${item.key}`)}
                badge={item.key === 'notifications' && unread > 0 ? unread : undefined}
              />
            ))}
          </SidebarGroup>
        </nav>
        <div className="border-t border-ink-900/10 p-3">
          <div className="rounded-xl border border-ink-900/10 bg-paper/70 p-3">
            <div className="flex items-center gap-2.5">
              <Avatar className="h-8 w-8">
                <AvatarFallback className="text-[11px]">{initials(displayName)}</AvatarFallback>
              </Avatar>
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-ink-900">{displayName}</p>
                <p className="truncate text-[11px] text-ink-500">{t('layout.citizenAccount')}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={logout}
              className="mt-3 flex min-h-9 w-full items-center justify-center gap-1.5 rounded-lg border border-ink-900/10 bg-white text-xs font-semibold text-ink-700 transition hover:border-red-200 hover:bg-red-50 hover:text-red-700"
            >
              <LogOut className="h-3.5 w-3.5" /> {t('layout.signOut')}
            </button>
          </div>
        </div>
      </aside>

      <div className="lg:pl-[264px]">
        <header className="sticky top-0 z-20 border-b border-ink-900/10 bg-paper/90 backdrop-blur">
          <div className="flex h-16 items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
            <div className="flex items-center gap-3 lg:hidden">
              <Logo to="/app/dashboard" />
            </div>
            <div className="hidden min-w-0 items-center gap-2 text-sm text-ink-500 lg:flex">
              <span className="font-medium text-ink-700">{t('layout.citizenWorkspace')}</span>
              <span aria-hidden="true">/</span>
              <span className="truncate">
                {citizen.district ? `${citizen.district}, ${citizen.state}` : t('layout.yourAccount')}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <LanguageToggle compact />
              <Link
                to="/app/notifications"
                className="relative inline-flex h-10 w-10 items-center justify-center rounded-xl border border-ink-900/10 bg-white text-ink-700 transition hover:bg-paper"
                aria-label={`${t('layout.notificationsAria')}${unread ? `, ${t('layout.unread', { count: unread })}` : ''}`}
              >
                <Bell className="h-4 w-4" />
                {unread > 0 ? (
                  <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-amber-600 px-1 text-[10px] font-bold text-white">
                    {unread}
                  </span>
                ) : null}
              </Link>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    className="rounded-full outline-none ring-offset-2 focus-visible:ring-2 focus-visible:ring-emeraldteal-600"
                    aria-label={t('layout.openProfileMenu')}
                  >
                    <Avatar>
                      <AvatarFallback>{initials(displayName)}</AvatarFallback>
                    </Avatar>
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56">
                  <DropdownMenuLabel>{displayName}</DropdownMenuLabel>
                  <DropdownMenuItem onClick={() => navigate('/app/profile')}>
                    <UserRound /> {t('layout.profileSettings')}
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={logout}>
                    <LogOut /> {t('layout.signOut')}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
        </header>

        <main id="app-main" className="mx-auto w-full max-w-6xl px-4 py-6 pb-28 sm:px-6 lg:px-8 lg:py-8 lg:pb-12">
          <Outlet />
        </main>
      </div>

      <nav
        aria-label={t('layout.mobileNav')}
        className="fixed inset-x-0 bottom-0 z-30 border-t border-ink-900/10 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
      >
        <div className="mx-auto grid max-w-md grid-cols-5">
          {mobileNav.map((item) => {
            const Icon = item.icon
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  cn(
                    'flex min-h-[58px] flex-col items-center justify-center gap-1 px-1 py-2 text-[10px] font-medium transition',
                    isActive ? 'text-forest-800' : 'text-ink-500',
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    <span
                      className={cn(
                        'flex h-7 w-10 items-center justify-center rounded-full',
                        isActive && 'bg-forest-50',
                      )}
                    >
                      <Icon className="h-5 w-5" />
                    </span>
                    <span>{t(`nav.${item.key}`)}</span>
                  </>
                )}
              </NavLink>
            )
          })}
        </div>
      </nav>
    </div>
  )
}

function SidebarGroup({
  label,
  children,
  className,
}: {
  label: string
  children: React.ReactNode
  className?: string
}) {
  return (
    <div className={className}>
      <p className="px-3 pb-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-400">
        {label}
      </p>
      <div className="space-y-0.5">{children}</div>
    </div>
  )
}

function SidebarLink({
  to,
  icon: Icon,
  label,
  badge,
}: {
  to: string
  icon: React.ComponentType<{ className?: string }>
  label: string
  badge?: number
}) {
  return (
    <NavLink
      to={to}
      className={({ isActive }) =>
        cn(
          'flex min-h-11 items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition',
          isActive
            ? 'bg-forest-700 text-white shadow-sm'
            : 'text-ink-700 hover:bg-forest-50 hover:text-forest-800',
        )
      }
    >
      <Icon className="h-[18px] w-[18px]" />
      <span className="flex-1">{label}</span>
      {badge ? (
        <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-amber-600 px-1 text-[10px] font-bold text-white">
          {badge}
        </span>
      ) : null}
    </NavLink>
  )
}
