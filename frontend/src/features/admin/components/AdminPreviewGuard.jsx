import { Link, Navigate } from 'react-router'
import { ShieldAlert } from 'lucide-react'
import { useAdminData } from '../../../hooks/useAdminData'
import { useAuth } from '../../auth/useAuth'

/**
 * DEV-only route scope guard for Admin Portal preview roles.
 * Never replaces or bypasses production authentication (`ProtectedRoute`).
 */
export default function AdminPreviewGuard({ superAdminOnly = false, children }) {
  const { user, loading: authLoading } = useAuth()
  const { previewRole, loading } = useAdminData()
  const isOfflineDevPreview =
    import.meta.env.DEV && import.meta.env.VITE_USE_LOCAL_STUDENT_DATA === 'true' && !user

  if (authLoading || loading) {
    return (
      <div className="rounded-2xl border border-abes-border bg-abes-surface p-8 text-sm text-abes-muted shadow-xs">
        Verifying admin preview scope...
      </div>
    )
  }

  if (!isOfflineDevPreview && user?.role !== 'ADMIN') {
    return <Navigate to="/login" replace />
  }

  if (import.meta.env.DEV && superAdminOnly && previewRole === 'DEPARTMENT_ADMIN') {
    return (
      <section className="mx-auto max-w-lg rounded-2xl border border-abes-border bg-abes-surface p-8 text-center shadow-xs">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-abes-bg text-abes-maroon">
          <ShieldAlert className="h-6 w-6" />
        </div>
        <p className="mt-4 text-xs font-semibold tracking-wider text-abes-maroon uppercase">
          403 • Access Restricted
        </p>
        <h2 className="mt-1.5 text-xl font-semibold text-abes-navy">
          Super Admin Privileges Required
        </h2>
        <p className="mt-2 text-sm text-abes-muted">
          Department Admin (CSE) cannot access college-wide department configuration, user/role
          management, or global audit logs.
        </p>
        <Link
          to="/admin"
          className="mt-6 inline-flex items-center justify-center rounded-md bg-abes-maroon px-4 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-90"
        >
          Back to Admin Dashboard
        </Link>
      </section>
    )
  }

  return children
}
