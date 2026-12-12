import { BrowserRouter, Link, Navigate, Route, Routes } from 'react-router'
import FacultySectionPlaceholder from '../features/faculty/pages/FacultySectionPlaceholder'
import StudentDashboardPage from '../features/student/StudentDashboardPage'
import StudentAttendancePage from '../features/student/pages/StudentAttendancePage'
import StudentCalendarPage from '../features/student/pages/StudentCalendarPage'
import StudentClassesPage from '../features/student/pages/StudentClassesPage'
import StudentProfilePage from '../features/student/pages/StudentProfilePage'
import StudentResultsPage from '../features/student/pages/StudentResultsPage'
import FacultyDashboardLayout from '../layouts/FacultyDashboardLayout'
import StudentDashboardLayout from '../layouts/StudentDashboardLayout'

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

export default function AppRoutes() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Navigate to="/student" replace />} />
        <Route path="/login" element={<Navigate to="/student" replace />} />

        <Route path="/student" element={<StudentDashboardLayout />}>
          <Route index element={<StudentDashboardPage />} />
          <Route path="attendance" element={<StudentAttendancePage />} />
          <Route path="classes" element={<StudentClassesPage />} />
          <Route path="results" element={<StudentResultsPage />} />
          <Route path="calendar" element={<StudentCalendarPage />} />
          <Route path="profile" element={<StudentProfilePage />} />
        </Route>

        <Route path="/faculty" element={<FacultyDashboardLayout />}>
          <Route
            index
            element={
              <FacultySectionPlaceholder
                title="Faculty Overview"
                description="Today's teaching schedule, assigned subjects, and quick faculty actions."
              />
            }
          />
          <Route
            path="classes"
            element={
              <FacultySectionPlaceholder
                title="My Classes"
                description="Weekly faculty teaching timetable, sections, and classroom/lab allocations."
              />
            }
          />
          <Route
            path="attendance"
            element={
              <FacultySectionPlaceholder
                title="Attendance Management"
                description="Subject-wise student attendance register, marking, and submission status."
              />
            }
          />
          <Route
            path="students"
            element={
              <FacultySectionPlaceholder
                title="My Students"
                description="Assigned section student directory with search and academic overview."
              />
            }
          />
          <Route
            path="marks"
            element={
              <FacultySectionPlaceholder
                title="Marks & Assessment"
                description="Internal assessment records and marks entry for assigned subjects."
              />
            }
          />
          <Route
            path="calendar"
            element={
              <FacultySectionPlaceholder
                title="Academic Calendar"
                description="Academic events, examination schedules, holidays, and college announcements."
              />
            }
          />
          <Route
            path="profile"
            element={
              <FacultySectionPlaceholder
                title="Faculty Profile"
                description="Official faculty details, department, employee identification, and contact info."
              />
            }
          />
        </Route>

        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </BrowserRouter>
  )
}
