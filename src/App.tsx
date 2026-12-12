import { LoginPage } from './pages/Login'
import { lazy, Suspense, useEffect } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { Toaster } from 'sonner'
import './lib/i18n'
import i18n from './lib/i18n'
import { PublicLayout } from './components/layout/PublicLayout'
import { CitizenLayout } from './components/layout/CitizenLayout'
import { OfficerLayout } from './components/layout/OfficerLayout'
import { LandingPage } from './pages/LandingPage'
import { OnboardingPage } from './pages/OnboardingPage'
import { PageSkeleton } from './components/shared/Loading'
import { NotFoundPage } from './pages/NotFoundPage'
import { useAppStore } from './store/useAppStore'


// Citizen screens are split by route; the landing page stays in the initial bundle.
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

  useEffect(() => {
    void i18n.changeLanguage(language)
    document.documentElement.lang = language === 'ta' ? 'ta' : 'en'
  }, [language])

  useEffect(() => {
    const root = document.documentElement
    root.classList.toggle('large-text', accessibility.largeText)
    root.classList.toggle('high-contrast', accessibility.highContrast)
    root.classList.toggle('reduce-motion', accessibility.reduceMotion)
  }, [accessibility])

  return null
}

function RequireProfile({ children }: { children: React.ReactNode }) {
  const onboardingComplete = useAppStore((state) => state.citizen.onboardingComplete)
  if (!onboardingComplete) return <Navigate to="/onboarding" replace />
  return <>{children}</>
}

export default function App() {
  return (
    <BrowserRouter>
      <AppEffects />
      <ScrollToTop />
      <Suspense fallback={<div className="mx-auto max-w-5xl p-6"><PageSkeleton /></div>}>
     <Routes>
  {/* New Namma Seva Login Page */}
  <Route path="/" element={<LoginPage />} />

  {/* Existing public pages */}
  <Route element={<PublicLayout />}>
    <Route path="home" element={<LandingPage />} />
    <Route path="onboarding" element={<OnboardingPage />} />
  </Route>

        <Route
          path="/app"
          element={
            <RequireProfile>
              <CitizenLayout />
            </RequireProfile>
          }
        >
          <Route index element={<Navigate to="/app/dashboard" replace />} />
          <Route path="dashboard" element={<DashboardPage />} />
          <Route path="assistant" element={<AssistantPage />} />
          <Route path="schemes" element={<SchemesPage />} />
          <Route path="schemes/:schemeId" element={<SchemeDetailPage />} />
          <Route path="documents" element={<DocumentsPage />} />
          <Route path="civic" element={<CivicLensPage />} />
          <Route path="services" element={<ServicesPage />} />
          <Route path="activity" element={<ActivityPage />} />
          <Route path="notifications" element={<NotificationsPage />} />
          <Route path="profile" element={<ProfilePage />} />
        </Route>

        <Route path="/officer" element={<OfficerLayout />}>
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
