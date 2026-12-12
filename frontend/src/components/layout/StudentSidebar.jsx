import { Award, BookOpen, Calendar, ClipboardCheck, LayoutDashboard, User } from 'lucide-react'
import PortalSidebar from './PortalSidebar'

const STUDENT_NAV_ITEMS = [
  { label: 'Overview', to: '/student', icon: LayoutDashboard, end: true },
  { label: 'Attendance', to: '/student/attendance', icon: ClipboardCheck, end: false },
  { label: 'Classes', to: '/student/classes', icon: BookOpen, end: false },
  { label: 'Result', to: '/student/results', icon: Award, end: false },
  { label: 'Calendar', to: '/student/calendar', icon: Calendar, end: false },
  { label: 'Profile', to: '/student/profile', icon: User, end: false },
]

export default function StudentSidebar(props) {
  return (
    <PortalSidebar
      {...props}
      sidebarId="student-sidebar"
      ariaLabel="Student navigation"
      portalTitle="Student Portal"
      navItems={STUDENT_NAV_ITEMS}
      devSwitchTarget={
        import.meta.env.DEV ? { to: '/faculty', label: 'Switch to Faculty Portal' } : null
      }
    />
  )
}
