import { useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router'
<<<<<<< HEAD
import { getAuthorizedRedirect } from './authRoutes'
import { useAuth } from './useAuth'

=======
import { Eye, EyeOff } from 'lucide-react'
import { setDevAdminPreviewRole } from '../../services/adminService'
import { useAuth } from './useAuth'

const ROLE_HOME_ROUTES = {
  ADMIN: '/admin',
  SUPER_ADMIN: '/admin',
  DEPARTMENT_ADMIN: '/admin',
  FACULTY: '/faculty',
  STUDENT: '/student',
}

function getAuthorizedRedirect(role, fromPath) {
  const defaultRoute = ROLE_HOME_ROUTES[role] || null
  if (!defaultRoute) {
    return null
  }
  if (!fromPath || typeof fromPath !== 'string') {
    return defaultRoute
  }
  if (
    (role === 'ADMIN' || role === 'SUPER_ADMIN' || role === 'DEPARTMENT_ADMIN') &&
    fromPath.startsWith('/admin')
  ) {
    return fromPath
  }
  if (role === 'FACULTY' && fromPath.startsWith('/faculty')) {
    return fromPath
  }
  if (role === 'STUDENT' && fromPath.startsWith('/student')) {
    return fromPath
  }
  return defaultRoute
}

>>>>>>> 99f754f41b6fd301ad5c516342630d19f9950bd9
export default function LoginPage() {
  const { user, loading, login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showForgotHelp, setShowForgotHelp] = useState(false)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-abes-bg text-sm text-abes-muted">
        Verifying session...
      </div>
    )
  }

  const existingUserTarget = user
    ? getAuthorizedRedirect(user.role, location.state?.from?.pathname)
    : null
  if (existingUserTarget) {
    return <Navigate to={existingUserTarget} replace />
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setError('')
    const trimmedEmail = email.trim()
    if (!trimmedEmail || !password) {
      setError('Please enter your institutional email and password.')
      return
    }
    setSubmitting(true)
    try {
      const loggedInUser = await login(trimmedEmail, password)
      const target = getAuthorizedRedirect(loggedInUser?.role, location.state?.from?.pathname)
      if (target) {
        navigate(target, { replace: true })
      } else {
        setError(
          `Account role (${loggedInUser?.role || 'UNKNOWN'}) is not supported in this portal.`
        )
      }
    } catch (err) {
      if (!err?.response) {
        setError('Unable to reach the authentication server. Please check your connection.')
      } else {
        const apiMsg = err.response.data?.message
        setError(
          Array.isArray(apiMsg)
            ? apiMsg.join(', ')
            : apiMsg || 'Sign in failed. Please check your credentials.'
        )
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-abes-bg p-6 text-abes-text">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 scale-105 bg-cover bg-center blur-[5px]"
        style={{ backgroundImage: "url('/images/abes-campus.jpg')" }}
      />
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-abes-bg/60" />

      <div className="relative z-10 mb-6 flex flex-col items-center text-center">
        <img
          src="/logo/abes-logo.png"
          alt="ABES Engineering College Logo"
          className="h-24 w-24 rounded-2xl object-contain drop-shadow-sm"
        />
        <h1 className="mt-3 text-xl font-bold tracking-tight text-abes-navy sm:text-2xl">
          ABES Engineering College
        </h1>
      </div>

      <div className="relative z-10 w-full max-w-md rounded-2xl border border-abes-border bg-abes-surface/95 p-7 shadow-lg backdrop-blur-md sm:p-8">
        {error && (
          <div
            role="alert"
            className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="email" className="block text-xs font-semibold text-abes-navy uppercase">
              Email
            </label>
            <input
              id="email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@abes.ac.in"
              className="mt-1.5 w-full rounded-md border border-abes-border bg-abes-bg px-3.5 py-2.5 text-sm text-abes-text placeholder:text-abes-muted focus:border-abes-maroon focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="password"
              className="block text-xs font-semibold text-abes-navy uppercase"
            >
              Password
            </label>
            <div className="relative mt-1.5">
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                required
                minLength={8}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                className="w-full rounded-md border border-abes-border bg-abes-bg py-2.5 pr-11 pl-3.5 text-sm text-abes-text placeholder:text-abes-muted focus:border-abes-maroon focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute inset-y-0 right-2 inline-flex items-center px-1.5 text-abes-muted hover:text-abes-navy"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setShowForgotHelp((prev) => !prev)}
              className="text-xs font-semibold text-abes-maroon hover:underline"
            >
              Forgot password?
            </button>
          </div>

          {showForgotHelp && (
            <div className="rounded-md border border-abes-border bg-abes-bg px-3.5 py-2.5 text-xs text-abes-muted">
              Please contact the ABES ERP Cell or your Department Administrator to reset your
              institutional password.
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-md bg-abes-maroon px-4 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-60"
          >
            {submitting ? 'Signing in...' : 'Sign In'}
          </button>
        </form>
      </div>

      {import.meta.env.DEV && import.meta.env.VITE_USE_LOCAL_STUDENT_DATA === 'true' && !user && (
        <div className="relative z-10 mt-4 w-full max-w-md rounded-2xl border border-abes-border bg-abes-surface/90 p-4 shadow-xs backdrop-blur-sm">
          <p className="text-center text-[11px] font-semibold tracking-wide text-abes-muted uppercase">
            DEV Mode Preview (No Backend Auth)
          </p>
          <div className="mt-2.5 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => navigate('/student', { replace: true })}
              className="rounded-md border border-abes-border bg-abes-bg px-3 py-1.5 text-xs font-medium text-abes-navy transition-colors hover:border-abes-maroon hover:text-abes-maroon"
            >
              Student Portal
            </button>
            <button
              type="button"
              onClick={() => navigate('/faculty', { replace: true })}
              className="rounded-md border border-abes-border bg-abes-bg px-3 py-1.5 text-xs font-medium text-abes-navy transition-colors hover:border-abes-maroon hover:text-abes-maroon"
            >
              Teacher Portal
            </button>
            <button
              type="button"
              onClick={async () => {
                await setDevAdminPreviewRole('SUPER_ADMIN')
                navigate('/admin', { replace: true })
              }}
              className="rounded-md border border-abes-border bg-abes-bg px-3 py-1.5 text-xs font-medium text-abes-navy transition-colors hover:border-abes-maroon hover:text-abes-maroon"
            >
              Super Admin Portal
            </button>
            <button
              type="button"
              onClick={async () => {
                await setDevAdminPreviewRole('DEPARTMENT_ADMIN')
                navigate('/admin', { replace: true })
              }}
              className="rounded-md border border-abes-border bg-abes-bg px-3 py-1.5 text-xs font-medium text-abes-navy transition-colors hover:border-abes-maroon hover:text-abes-maroon"
            >
              Department Admin (CSE)
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
