import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { landingPathFor, useAuthStore } from '../../store/useAuthStore'
import { useAppStore } from '../../store/useAppStore'
import type { Role } from '../../types'

/**
 * Route guard for every authenticated area.
 * - Signed-out users are sent to /login with the requested path remembered.
 * - Signed-in users who lack the required role are sent to their own home.
 */
export function RequireAuth({ role, children }: { role?: Role; children: ReactNode }) {
  const session = useAuthStore((state) => state.session)
  const profileComplete = useAppStore((state) => state.citizen.onboardingComplete)
  const location = useLocation()

  if (!session) {
    return <Navigate to="/login" replace state={{ from: `${location.pathname}${location.search}` }} />
  }

  if (role && session.user.role !== role) {
    return <Navigate to={landingPathFor(session, { profileComplete })} replace />
  }

  return <>{children}</>
}

/** Keeps signed-in users away from the login and registration screens. */
export function RedirectIfAuthenticated({ children }: { children: ReactNode }) {
  const session = useAuthStore((state) => state.session)
  const profileComplete = useAppStore((state) => state.citizen.onboardingComplete)
  if (!session) return <>{children}</>
  return <Navigate to={landingPathFor(session, { profileComplete })} replace />
}
