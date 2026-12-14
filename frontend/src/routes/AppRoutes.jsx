import { BrowserRouter, Link, Navigate, Route, Routes } from 'react-router'
import AdminDashboardPage from '../features/admin/AdminDashboardPage'
import AdminPreviewGuard from '../features/admin/components/AdminPreviewGuard'
import LoginPage from '../features/auth/LoginPage'
import ProtectedRoute from '../features/auth/ProtectedRoute'
import { useAuth } from '../features/auth/useAuth'
import AdminAttendancePage from '../features/admin/pages/AdminAttendancePage'
import AdminAuditLogsPage from '../features/admin/pages/AdminAuditLogsPage'
import AdminCalendarPage from '../features/admin/pages/AdminCalendarPage'
import AdminReportsPage from '../features/admin/pages/AdminReportsPage'
import ClassManagementPage from '../features/admin/pages/ClassManagementPage'
import DepartmentManagementPage from '../features/admin/pages/DepartmentManagementPage'
import FacultyAllocationPage from '../features/admin/pages/FacultyAllocationPage'
import FacultyManagementPage from '../features/admin/pages/FacultyManagementPage'
import StudentManagementPage from '../features/admin/pages/StudentManagementPage'
import SubjectManagementPage from '../features/admin/pages/SubjectManagementPage'
import TimetableManagementPage from '../features/admin/pages/TimetableManagementPage'
import UserManagementPage from '../features/admin/pages/UserManagementPage'
import LoginPage from '../features/auth/LoginPage'
import ProtectedRoute from '../features/auth/ProtectedRoute'
import { ROLE_HOME_ROUTES } from '../features/auth/authRoutes'
import { useAuth } from '../features/auth/useAuth'
import FacultyDashboardPage from '../features/faculty/FacultyDashboardPage'
import FacultyAssignmentsPage from '../features/faculty/pages/FacultyAssignmentsPage'
import FacultyAttendancePage from '../features/faculty/pages/FacultyAttendancePage'
import FacultyCalendarPage from '../features/faculty/pages/FacultyCalendarPage'
import FacultyClassesPage from '../features/faculty/pages/FacultyClassesPage'
import FacultyProfilePage from '../features/faculty/pages/FacultyProfilePage'
import FacultyStudentsPage from '../features/faculty/pages/FacultyStudentsPage'
import StudentDashboardPage from '../features/student/StudentDashboardPage'
import StudentAssignmentsPage from '../features/student/pages/StudentAssignmentsPage'
import StudentAttendancePage from '../features/student/pages/StudentAttendancePage'
import StudentCalendarPage from '../features/student/pages/StudentCalendarPage'
import StudentClassesPage from '../features/student/pages/StudentClassesPage'
import StudentProfilePage from '../features/student/pages/StudentProfilePage'
import StudentResultsPage from '../features/student/pages/StudentResultsPage'
import AdminDashboardLayout from '../layouts/AdminDashboardLayout'
import FacultyDashboardLayout from '../layouts/FacultyDashboardLayout'
import StudentDashboardLayout from '../layouts/StudentDashboardLayout'

function RootRedirect() {
  const { user, loading } = useAuth()

  if (!user && import.meta.env.DEV && import.meta.env.VITE_USE_LOCAL_STUDENT_DATA === 'true') {
    return <Navigate to="/student" replace />
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-abes-bg text-sm text-abes-muted">
        Verifying session...
      </div>
    )
  }

  if (user && ROLE_HOME_ROUTES[user.role]) {
    return <Navigate to={ROLE_HOME_ROUTES[user.role]} replace />
  }

  return <Navigate to="/login" replace />
}

function NotFoundPage() {
  const { user } = useAuth()
  const homePath = user && ROLE_HOME_ROUTES[user.role] ? ROLE_HOME_ROUTES[user.role] : '/login'

  return (
    <div className="flex min-h-screen items-center justify-center bg-abes-bg p-6 text-abes-text">
      <div className="w-full max-w-md rounded-2xl border border-abes-border bg-abes-surface p-8 text-center shadow-xs">
        <p className="text-xs font-semibold tracking-wider text-abes-maroon uppercase">404</p>
        <h1 className="mt-2 text-xl font-semibold text-abes-navy">Page Not Found</h1>
        <p className="mt-2 text-sm text-abes-muted">
          The requested route does not exist in the College ERP Portal.
        </p>
        <Link
          to={homePath}
          className="mt-6 inline-flex items-center justify-center rounded-xl bg-abes-maroon px-4 py-2.5 text-sm font-medium text-white transition-opacity hover:opacity-90"
        >
          {user ? 'Back to Portal' : 'Go to Sign In'}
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
      <Routes>
<<<<<<< HEAD
        <Route path="/" element={<RootRedirect />} />
=======
        <Route path="/" element={<HomeRedirect />} />
>>>>>>> 99f754f41b6fd301ad5c516342630d19f9950bd9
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
<<<<<<< HEAD
            <ProtectedRoute allowedRoles={['ADMIN']}>
=======
            <ProtectedRoute allowedRoles={['ADMIN', 'SUPER_ADMIN', 'DEPARTMENT_ADMIN']}>
>>>>>>> 99f754f41b6fd301ad5c516342630d19f9950bd9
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
    </BrowserRouter>
  )
}
