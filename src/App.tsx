import { lazy, Suspense, useEffect } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { Toaster, toast } from 'sonner'
import './lib/i18n'
import i18n from './lib/i18n'
import { PublicLayout } from './components/layout/PublicLayout'
import { CitizenLayout } from './components/layout/CitizenLayout'
import { OfficerLayout } from './components/layout/OfficerLayout'
import { RequireAuth, RedirectIfAuthenticated } from './components/auth/ProtectedRoute'
import { LandingPage } from './pages/LandingPage'
import { LoginPage } from './pages/Login'
import { RegisterPage } from './pages/RegisterPage'
import { ForgotPasswordPage } from './pages/ForgotPasswordPage'
import { PageSkeleton } from './components/shared/Loading'
import { NotFoundPage } from './pages/NotFoundPage'
import { useAppStore } from './store/useAppStore'
import { useAuthStore } from './store/useAuthStore'
import { SESSION_EXPIRED_EVENT } from './lib/http'

// Citizen screens are split by route; the landing and auth pages stay in the initial bundle.
const DashboardPage = lazy(() =>
  import('./pages/DashboardPage').then((module) => ({ default: module.DashboardPage })),
)
const AssistantPage = lazy(() =>
  import('./pages/AssistantPage').then((module) => ({ default: module.AssistantPage })),
)
const SchemesPage = lazy(() =>
  import('./pages/SchemesPage').then((module) => ({ default: module.SchemesPage })),
)
const SchemeDetailPage = lazy(() =>
  import('./pages/SchemeDetailPage').then((module) => ({ default: module.SchemeDetailPage })),
)
const DocumentsPage = lazy(() =>
  import('./pages/DocumentsPage').then((module) => ({ default: module.DocumentsPage })),
)
const CivicLensPage = lazy(() =>
  import('./pages/CivicLensPage').then((module) => ({ default: module.CivicLensPage })),
)
const ServicesPage = lazy(() =>
  import('./pages/ServicesPage').then((module) => ({ default: module.ServicesPage })),
)
const ActivityPage = lazy(() =>
  import('./pages/ActivityPage').then((module) => ({ default: module.ActivityPage })),
)
const NotificationsPage = lazy(() =>
  import('./pages/NotificationsPage').then((module) => ({ default: module.NotificationsPage })),
)
const ProfilePage = lazy(() =>
  import('./pages/ProfilePage').then((module) => ({ default: module.ProfilePage })),
)

// Officer screens (and Recharts) load on demand to keep the citizen bundle lean.
const OfficerOverviewPage = lazy(() =>
  import('./pages/officer/OfficerOverviewPage').then((module) => ({ default: module.OfficerOverviewPage })),
)
const OfficerQueuePage = lazy(() =>
  import('./pages/officer/OfficerQueuePage').then((module) => ({ default: module.OfficerQueuePage })),
)
const OfficerComplaintPage = lazy(() =>
  import('./pages/officer/OfficerComplaintPage').then((module) => ({ default: module.OfficerComplaintPage })),
)
const OfficerAnalyticsPage = lazy(() =>
  import('./pages/officer/OfficerAnalyticsPage').then((module) => ({ default: module.OfficerAnalyticsPage })),
)
const OfficerDocumentsPage = lazy(() =>
  import('./pages/officer/OfficerDocumentsPage').then((module) => ({ default: module.OfficerDocumentsPage })),
)

function ScrollToTop() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' })
  }, [pathname])
  return null
}

function AppEffects() {
  const language = useAppStore((state) => state.language)
  const accessibility = useAppStore((state) => state.citizen.accessibility)
  const session = useAuthStore((state) => state.session)
  const role = useAppStore((state) => state.role)
  const citizenId = useAppStore((state) => state.citizen.id)
  const onboardingComplete = useAppStore((state) => state.citizen.onboardingComplete)
  const syncFromBackend = useAppStore((state) => state.syncFromBackend)

  // Load complaints and service requests from the API when the account changes
  // and whenever the tab becomes visible again, so officer updates reach citizens.
  useEffect(() => {
    void syncFromBackend()
  }, [syncFromBackend, role, citizenId, onboardingComplete])

  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible') void syncFromBackend()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [syncFromBackend])

  // Keep the officer queue current while a citizen files a complaint in another
  // tab or on another device.
  useEffect(() => {
    if (role !== 'officer') return
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void syncFromBackend()
    }, 30_000)
    return () => window.clearInterval(timer)
  }, [role, syncFromBackend])

  useEffect(() => {
    void i18n.changeLanguage(language)
    document.documentElement.lang = language === 'ta' ? 'ta' : 'en'
  }, [language])

  // A rejected token (expired or signed out elsewhere) must never leave a
  // signed-in-looking screen behind.
  useEffect(() => {
    const onExpired = () => {
      const hadSession = Boolean(useAuthStore.getState().session)
      useAuthStore.getState().expireSession()
      useAppStore.getState().clearWorkspace()
      if (hadSession) toast.error('Your session ended. Please sign in again.')
    }
    window.addEventListener(SESSION_EXPIRED_EVENT, onExpired)
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, onExpired)
  }, [])

  useEffect(() => {
    const root = document.documentElement
    root.classList.toggle('large-text', accessibility.largeText)
    root.classList.toggle('high-contrast', accessibility.highContrast)
    root.classList.toggle('reduce-motion', accessibility.reduceMotion)
  }, [accessibility])

  // Signing out must never leave the previous account's data on screen.
  useEffect(() => {
    if (!session) useAppStore.getState().clearWorkspace()
  }, [session])

  return null
}

/** Requires a completed citizen profile on top of a valid session. */
function RequireProfile({ children }: { children: React.ReactNode }) {
  const onboardingComplete = useAppStore((state) => state.citizen.onboardingComplete)
  if (!onboardingComplete) return <Navigate to="/app/profile" replace />
  return <>{children}</>
}

export default function App() {
  return (
    <BrowserRouter>
      <AppEffects />
      <ScrollToTop />
      <Suspense fallback={<div className="mx-auto max-w-5xl p-6"><PageSkeleton /></div>}>
        <Routes>
          {/* Public marketing site */}
          <Route element={<PublicLayout />}>
            <Route index element={<LandingPage />} />
          </Route>

          {/* Authentication */}
          <Route
            path="/login"
            element={
              <RedirectIfAuthenticated>
                <LoginPage />
              </RedirectIfAuthenticated>
            }
          />
          <Route
            path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route
            path="/register"
            element={
              <RedirectIfAuthenticated>
                <RegisterPage />
              </RedirectIfAuthenticated>
            }
          />

          {/* Old profile-setup links now open the profile page */}
          <Route path="/onboarding" element={<Navigate to="/app/profile" replace />} />

          {/* Citizen workspace */}
          <Route
            path="/app"
            element={
              <RequireAuth role="citizen">
                <CitizenLayout />
              </RequireAuth>
            }
          >
            <Route index element={<Navigate to="/app/dashboard" replace />} />
            <Route path="dashboard" element={<RequireProfile><DashboardPage /></RequireProfile>} />
            <Route path="assistant" element={<RequireProfile><AssistantPage /></RequireProfile>} />
            <Route path="schemes" element={<RequireProfile><SchemesPage /></RequireProfile>} />
            <Route path="schemes/:schemeId" element={<RequireProfile><SchemeDetailPage /></RequireProfile>} />
            <Route path="documents" element={<RequireProfile><DocumentsPage /></RequireProfile>} />
            <Route path="civic" element={<RequireProfile><CivicLensPage /></RequireProfile>} />
            <Route path="services" element={<RequireProfile><ServicesPage /></RequireProfile>} />
            <Route path="activity" element={<RequireProfile><ActivityPage /></RequireProfile>} />
            <Route path="notifications" element={<RequireProfile><NotificationsPage /></RequireProfile>} />
            <Route path="profile" element={<ProfilePage />} />
          </Route>

          {/* Municipal officer console */}
          <Route
            path="/officer"
            element={
              <RequireAuth role="officer">
                <OfficerLayout />
              </RequireAuth>
            }
          >
            <Route
              index
              element={
                <Suspense fallback={<PageSkeleton />}>
                  <OfficerOverviewPage />
                </Suspense>
              }
            />
            <Route
              path="queue"
              element={
                <Suspense fallback={<PageSkeleton />}>
                  <OfficerQueuePage />
                </Suspense>
              }
            />
            <Route
              path="queue/:grievanceId"
              element={
                <Suspense fallback={<PageSkeleton />}>
                  <OfficerComplaintPage />
                </Suspense>
              }
            />
            <Route
              path="analytics"
              element={
                <Suspense fallback={<PageSkeleton />}>
                  <OfficerAnalyticsPage />
                </Suspense>
              }
            />
            <Route
              path="documents"
              element={
                <Suspense fallback={<PageSkeleton />}>
                  <OfficerDocumentsPage />
                </Suspense>
              }
            />
          </Route>

          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </Suspense>
      <Toaster
        position="top-right"
        richColors
        closeButton
        toastOptions={{ className: 'font-sans', duration: 4500 }}
      />
    </BrowserRouter>
  )
}
