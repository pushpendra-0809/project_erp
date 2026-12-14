import { Link, Navigate, useLocation, useNavigate } from 'react-router'
import { ROLE_HOME_ROUTES } from './authRoutes'
import { useAuth } from './useAuth'

<<<<<<< HEAD
=======
const ROLE_HOME_ROUTES = {
  ADMIN: '/admin',
  SUPER_ADMIN: '/admin',
  DEPARTMENT_ADMIN: '/admin',
  FACULTY: '/faculty',
  STUDENT: '/student',
}

>>>>>>> 99f754f41b6fd301ad5c516342630d19f9950bd9
export default function ProtectedRoute({ allowedRoles, children }) {
  const { user, loading, logout } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-abes-bg text-sm text-abes-muted">
        Verifying session...
      </div>
    )
  }

  // Allow offline UI development and portal switching in local dev when explicitly enabled and unauthenticated.
  if (!user && import.meta.env.DEV && import.meta.env.VITE_USE_LOCAL_STUDENT_DATA === 'true') {
    return children
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    const ownPortalPath = ROLE_HOME_ROUTES[user.role]
    const handleSwitchAccount = async () => {
      await logout()
      navigate('/login', { replace: true })
    }

    return (
      <div className="flex min-h-screen items-center justify-center bg-abes-bg p-6 text-abes-text">
        <div className="w-full max-w-md rounded-2xl border border-abes-border bg-abes-surface p-8 text-center shadow-xs">
          <p className="text-xs font-semibold tracking-wider text-abes-maroon uppercase">
            403 Forbidden
          </p>
          <h1 className="mt-2 text-xl font-semibold text-abes-navy">Access Restricted</h1>
          <p className="mt-2 text-sm text-abes-muted">
            Your account role ({user.role}) does not have permission to view this section.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            {ownPortalPath && (
              <Link
                to={ownPortalPath}
                className="inline-flex items-center justify-center rounded-xl border border-abes-border bg-abes-bg px-4 py-2.5 text-sm font-medium text-abes-navy transition-colors hover:bg-abes-border/40"
              >
                Back to My Portal
              </Link>
            )}
            <button
              type="button"
              onClick={handleSwitchAccount}
              className="inline-flex items-center justify-center rounded-xl bg-abes-maroon px-4 py-2.5 text-sm font-medium text-white transition-opacity hover:opacity-90"
            >
              Switch Account
            </button>
          </div>
        </div>
      </div>
    )
  }

  return children
}
