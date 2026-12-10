import { useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router'
import { useAuth } from './useAuth'

export default function LoginPage() {
  const { user, loading, login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  if (!loading && user) {
    const target = location.state?.from?.pathname || '/student'
    return <Navigate to={target} replace />
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      await login(email, password)
      const target = location.state?.from?.pathname || '/student'
      navigate(target, { replace: true })
    } catch (err) {
      const apiMsg = err?.response?.data?.message
      setError(
        Array.isArray(apiMsg)
          ? apiMsg.join(', ')
          : apiMsg || 'Sign in failed. Please check your credentials.'
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-abes-bg p-6 text-abes-text">
      <div className="w-full max-w-md rounded-2xl border border-abes-border bg-abes-surface p-8 shadow-xs">
        <div className="mb-6">
          <p className="text-xs font-semibold tracking-wider text-abes-maroon uppercase">
            ABES Engineering College
          </p>
          <h1 className="mt-1 text-2xl font-bold text-abes-navy">College ERP Sign In</h1>
          <p className="mt-1 text-sm text-abes-muted">
            Sign in with your institutional account to access your portal.
          </p>
        </div>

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
              placeholder="student@abes.ac.in"
              className="mt-1.5 w-full rounded-xl border border-abes-border bg-abes-bg px-3.5 py-2.5 text-sm text-abes-text placeholder:text-abes-muted focus:border-abes-navy focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="password"
              className="block text-xs font-semibold text-abes-navy uppercase"
            >
              Password
            </label>
            <input
              id="password"
              type="password"
              required
              minLength={8}
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••••••"
              className="mt-1.5 w-full rounded-xl border border-abes-border bg-abes-bg px-3.5 py-2.5 text-sm text-abes-text placeholder:text-abes-muted focus:border-abes-navy focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-xl bg-abes-maroon px-4 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-60"
          >
            {submitting ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        {import.meta.env.DEV && (
          <div className="mt-6 rounded-xl border border-abes-border bg-abes-bg p-3.5 text-xs text-abes-muted">
            <p className="font-semibold text-abes-navy">Dev Demo Credentials</p>
            <p className="mt-1">Student: student@abes.ac.in / CollegeERP@2026</p>
            <button
              type="button"
              onClick={() => {
                setEmail('student@abes.ac.in')
                setPassword('CollegeERP@2026')
              }}
              className="mt-2 text-xs font-semibold text-abes-maroon hover:underline"
            >
              Fill Student Demo
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
