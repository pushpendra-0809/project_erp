import { Suspense, lazy } from 'react'
import { BrowserRouter, Link, Navigate, Route, Routes } from 'react-router'
import LoginPage from '../features/auth/LoginPage'
import ProtectedRoute from '../features/auth/ProtectedRoute'
import { useAuth } from '../features/auth/useAuth'

const AdminDashboardLayout = lazy(() => import('../layouts/AdminDashboardLayout'))
const FacultyDashboardLayout = lazy(() => import('../layouts/FacultyDashboardLayout'))
const StudentDashboardLayout = lazy(() => import('../layouts/StudentDashboardLayout'))
const AdminPreviewGuard = lazy(() => import('../features/admin/components/AdminPreviewGuard'))

const AdminDashboardPage = lazy(() => import('../features/admin/AdminDashboardPage'))
const AdminAttendancePage = lazy(() => import('../features/admin/pages/AdminAttendancePage'))
const AdminAuditLogsPage = lazy(() => import('../features/admin/pages/AdminAuditLogsPage'))
const AdminCalendarPage = lazy(() => import('../features/admin/pages/AdminCalendarPage'))
const AdminReportsPage = lazy(() => import('../features/admin/pages/AdminReportsPage'))
const ClassManagementPage = lazy(() => import('../features/admin/pages/ClassManagementPage'))
const DepartmentManagementPage = lazy(
  () => import('../features/admin/pages/DepartmentManagementPage')
)
const FacultyAllocationPage = lazy(() => import('../features/admin/pages/FacultyAllocationPage'))
const FacultyManagementPage = lazy(() => import('../features/admin/pages/FacultyManagementPage'))
const StudentManagementPage = lazy(() => import('../features/admin/pages/StudentManagementPage'))
const SubjectManagementPage = lazy(() => import('../features/admin/pages/SubjectManagementPage'))
const TimetableManagementPage = lazy(
  () => import('../features/admin/pages/TimetableManagementPage')
)
const UserManagementPage = lazy(() => import('../features/admin/pages/UserManagementPage'))

const FacultyDashboardPage = lazy(() => import('../features/faculty/FacultyDashboardPage'))
const FacultyAssignmentsPage = lazy(
  () => import('../features/faculty/pages/FacultyAssignmentsPage')
)
const FacultyAttendancePage = lazy(() => import('../features/faculty/pages/FacultyAttendancePage'))
const FacultyCalendarPage = lazy(() => import('../features/faculty/pages/FacultyCalendarPage'))
const FacultyClassesPage = lazy(() => import('../features/faculty/pages/FacultyClassesPage'))
const FacultyProfilePage = lazy(() => import('../features/faculty/pages/FacultyProfilePage'))
const FacultyStudentsPage = lazy(() => import('../features/faculty/pages/FacultyStudentsPage'))

const StudentDashboardPage = lazy(() => import('../features/student/StudentDashboardPage'))
const StudentAssignmentsPage = lazy(
  () => import('../features/student/pages/StudentAssignmentsPage')
)
const StudentAttendancePage = lazy(() => import('../features/student/pages/StudentAttendancePage'))
const StudentCalendarPage = lazy(() => import('../features/student/pages/StudentCalendarPage'))
const StudentClassesPage = lazy(() => import('../features/student/pages/StudentClassesPage'))
const StudentProfilePage = lazy(() => import('../features/student/pages/StudentProfilePage'))
const StudentResultsPage = lazy(() => import('../features/student/pages/StudentResultsPage'))

function PortalRouteFallback() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center bg-abes-bg p-6 text-sm text-abes-muted">
      Loading portal module...
    </div>
  )
}

function NotFoundPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-abes-bg p-6 text-abes-text">
      <div className="w-full max-w-md rounded-2xl border border-abes-border bg-abes-surface p-8 text-center shadow-xs">
        <p className="text-xs font-semibold tracking-wider text-abes-maroon uppercase">404</p>
        <h1 className="mt-2 text-xl font-semibold text-abes-navy">Page Not Found</h1>
        <p className="mt-2 text-sm text-abes-muted">
          The requested route does not exist in the College ERP Portal.
        </p>
        <Link
          to="/student"
          className="mt-6 inline-flex items-center justify-center rounded-xl bg-abes-maroon px-4 py-2.5 text-sm font-medium text-white transition-opacity hover:opacity-90"
        >
          Back to Overview
        </Link>
      </div>
    </div>
  )
}

const ROLE_HOME_ROUTES = {
  ADMIN: '/admin',
  SUPER_ADMIN: '/admin',
  DEPARTMENT_ADMIN: '/admin',
  FACULTY: '/faculty',
  STUDENT: '/student',
}

function HomeRedirect() {
  const { user, loading } = useAuth()
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-abes-bg text-sm text-abes-muted">
        Verifying session...
      </div>
    )
  }
  if (user) {
    return <Navigate to={ROLE_HOME_ROUTES[user.role] || '/login'} replace />
  }
  if (import.meta.env.DEV && import.meta.env.VITE_USE_LOCAL_STUDENT_DATA === 'true') {
    return <Navigate to="/student" replace />
  }
  return <Navigate to="/login" replace />
}

export default function AppRoutes() {
  return (
    <BrowserRouter>
      <Suspense fallback={<PortalRouteFallback />}>
        <Routes>
          <Route path="/" element={<HomeRedirect />} />
          <Route path="/login" element={<LoginPage />} />

          <Route
            path="/student"
            element={
              <ProtectedRoute allowedRoles={['STUDENT']}>
                <StudentDashboardLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<StudentDashboardPage />} />
            <Route path="attendance" element={<StudentAttendancePage />} />
            <Route path="classes" element={<StudentClassesPage />} />
            <Route path="assignments" element={<StudentAssignmentsPage />} />
            <Route path="results" element={<StudentResultsPage />} />
            <Route path="calendar" element={<StudentCalendarPage />} />
            <Route path="profile" element={<StudentProfilePage />} />
          </Route>

          <Route
            path="/faculty"
            element={
              <ProtectedRoute allowedRoles={['FACULTY']}>
                <FacultyDashboardLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<FacultyDashboardPage />} />
            <Route path="classes" element={<FacultyClassesPage />} />
            <Route path="attendance" element={<FacultyAttendancePage />} />
            <Route path="students" element={<FacultyStudentsPage />} />
            <Route path="assignments" element={<FacultyAssignmentsPage />} />
            <Route path="calendar" element={<FacultyCalendarPage />} />
            <Route path="profile" element={<FacultyProfilePage />} />
          </Route>

          <Route
            path="/admin"
            element={
              <ProtectedRoute allowedRoles={['ADMIN', 'SUPER_ADMIN', 'DEPARTMENT_ADMIN']}>
                <AdminDashboardLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<AdminDashboardPage />} />
            <Route path="students" element={<StudentManagementPage />} />
            <Route path="faculty" element={<FacultyManagementPage />} />
            <Route path="departments" element={<DepartmentManagementPage />} />
            <Route path="classes" element={<ClassManagementPage />} />
            <Route path="subjects" element={<SubjectManagementPage />} />
            <Route path="allocations" element={<FacultyAllocationPage />} />
            <Route path="timetable" element={<TimetableManagementPage />} />
            <Route path="attendance" element={<AdminAttendancePage />} />
            <Route path="calendar" element={<AdminCalendarPage />} />
            <Route
              path="users"
              element={
                <AdminPreviewGuard superAdminOnly>
                  <UserManagementPage />
                </AdminPreviewGuard>
              }
            />
            <Route path="reports" element={<AdminReportsPage />} />
            <Route
              path="audit-logs"
              element={
                <AdminPreviewGuard superAdminOnly>
                  <AdminAuditLogsPage />
                </AdminPreviewGuard>
              }
            />
          </Route>

          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  )
}
