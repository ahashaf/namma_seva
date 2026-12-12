import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { useAuthStore } from '../store/useAuthStore'
import { useAppStore } from '../store/useAppStore'

/**
 * Single logout path used by every layout: clears the auth session, clears the
 * workspace so the next account starts clean, then returns to the login screen.
 */
export function useLogout() {
  const navigate = useNavigate()
  const logout = useAuthStore((state) => state.logout)

  return async () => {
    await logout()
    useAppStore.getState().clearWorkspace()
    toast.success('You have been signed out.')
    navigate('/login', { replace: true })
  }
}
