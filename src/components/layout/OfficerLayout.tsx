import { NavLink, Outlet } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { BarChart3, Bell, ClipboardList, FileCheck2, LayoutDashboard, LogOut, ShieldCheck } from 'lucide-react'
import { LogoMark } from '../shared/Logo'
import { LanguageToggle } from '../shared/LanguageToggle'
import { useAppStore } from '../../store/useAppStore'
import { useAuthStore } from '../../store/useAuthStore'
import { useLogout } from '../../auth/useLogout'
import { cn, initials } from '../../lib/utils'

const officerNav = [
  { to: '/officer', key: 'overview', icon: LayoutDashboard, end: true },
  { to: '/officer/queue', key: 'queue', icon: ClipboardList },
  { to: '/officer/documents', key: 'review', icon: FileCheck2 },
  { to: '/officer/analytics', key: 'analytics', icon: BarChart3 },
]

export function OfficerLayout() {
  const { t } = useTranslation()
  const logout = useLogout()
  const session = useAuthStore((state) => state.session)
  const grievances = useAppStore((state) => state.grievances)
  const open = grievances.filter((item) => item.status !== 'resolved').length
  const officerName = session?.user.name ?? t('common.officer')
  const designation = session?.user.designation ?? t('common.officer')

  return (
    <div className="min-h-screen bg-paper">
      <a
        href="#officer-main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-forest-700 focus:px-4 focus:py-2 focus:text-white"
      >
        {t('layout.skipToContent')}
      </a>

      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[264px] flex-col bg-forest-900 text-forest-100 lg:flex">
        <div className="flex h-16 items-center gap-2.5 border-b border-white/10 px-5">
          <LogoMark className="bg-white/10" />
          <div className="leading-tight">
            <p className="text-sm font-bold text-white">Namma Seva</p>
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-forest-300">
              {t('layout.officerConsole')}
            </p>
          </div>
        </div>
        <nav aria-label={t('layout.officerNav')} className="flex-1 overflow-y-auto px-3 py-4">
          <p className="px-3 pb-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-forest-400">
            {t('layout.municipalOperations')}
          </p>
          <div className="space-y-0.5">
            {officerNav.map((item) => {
              const Icon = item.icon
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    cn(
                      'flex min-h-11 items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition',
                      isActive
                        ? 'bg-white text-forest-900 shadow-sm'
                        : 'text-forest-100/85 hover:bg-white/10 hover:text-white',
                    )
                  }
                >
                  <Icon className="h-[18px] w-[18px]" />
                  <span className="flex-1">{t(`nav.${item.key}`)}</span>
                  {item.key === 'queue' && open > 0 ? (
                    <span className="rounded-full bg-amber-500 px-1.5 py-0.5 text-[10px] font-bold text-forest-950">
                      {open}
                    </span>
                  ) : null}
                </NavLink>
              )
            })}
          </div>
        </nav>
        <div className="space-y-2 border-t border-white/10 p-3">
          <div className="rounded-xl bg-white/5 p-3 text-xs leading-relaxed text-forest-100/80">
            <p className="flex items-center gap-1.5 font-semibold text-white">
              <ShieldCheck className="h-3.5 w-3.5" /> {officerName}
            </p>
            <p className="mt-1 truncate">{designation}</p>
          </div>
          <button
            type="button"
            onClick={logout}
            className="flex min-h-10 w-full items-center gap-2 rounded-xl px-3 text-xs font-semibold text-forest-100 transition hover:bg-white/10"
          >
            <LogOut className="h-4 w-4" /> {t('layout.signOut')}
          </button>
        </div>
      </aside>

      <div className="lg:pl-[264px]">
        <header className="sticky top-0 z-20 border-b border-ink-900/10 bg-paper/90 backdrop-blur">
          <div className="flex h-16 items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-forest-700 text-white lg:hidden">
                <ShieldCheck className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-ink-900">{t('layout.wardOperations')}</p>
                <p className="truncate text-xs text-ink-500">{t('layout.officerWorkspace')}</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <LanguageToggle compact />
              <NavLink
                to="/officer/queue"
                className="relative inline-flex h-10 w-10 items-center justify-center rounded-xl border border-ink-900/10 bg-white text-ink-700 transition hover:bg-paper"
                aria-label={t('layout.queueAria', { count: open })}
              >
                <Bell className="h-4 w-4" />
                {open > 0 ? (
                  <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-amber-600 px-1 text-[10px] font-bold text-white">
                    {open}
                  </span>
                ) : null}
              </NavLink>
              <span className="flex h-10 items-center gap-2 rounded-xl border border-ink-900/10 bg-white px-2.5">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-forest-100 text-[10px] font-bold text-forest-800">
                  {initials(officerName)}
                </span>
                <span className="hidden text-xs font-medium text-ink-700 sm:block">
                  {officerName}
                  <span className="ml-1 text-ink-400">· {t('layout.officerLabel')}</span>
                </span>
              </span>
              <button
                type="button"
                onClick={logout}
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-ink-900/10 bg-white text-ink-700 transition hover:border-red-200 hover:bg-red-50 hover:text-red-700"
                aria-label={t('layout.signOut')}
                title={t('layout.signOut')}
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          </div>
        </header>

        <main id="officer-main" className="mx-auto w-full max-w-7xl px-4 py-6 pb-16 sm:px-6 lg:px-8 lg:py-8">
          <Outlet />
        </main>

        <nav
          aria-label={t('layout.officerMobileNav')}
          className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-ink-900/10 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
        >
          {officerNav.map((item) => {
            const Icon = item.icon
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  cn(
                    'flex min-h-[58px] flex-col items-center justify-center gap-1 py-2 text-[10px] font-medium',
                    isActive ? 'text-forest-800' : 'text-ink-500',
                  )
                }
              >
                <Icon className="h-5 w-5" />
                {t(`nav.${item.key}`)}
              </NavLink>
            )
          })}
        </nav>
      </div>
    </div>
  )
}
