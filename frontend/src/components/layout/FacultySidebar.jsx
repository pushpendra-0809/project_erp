import {
  Award,
  BookOpen,
  Calendar,
  ClipboardCheck,
  LayoutDashboard,
  User,
  Users,
} from 'lucide-react'
import PortalSidebar from './PortalSidebar'

const FACULTY_NAV_ITEMS = [
  { label: 'Overview', to: '/faculty', icon: LayoutDashboard, end: true },
  { label: 'My Classes', to: '/faculty/classes', icon: BookOpen, end: false },
  { label: 'Attendance', to: '/faculty/attendance', icon: ClipboardCheck, end: false },
  { label: 'My Students', to: '/faculty/students', icon: Users, end: false },
  { label: 'Marks', to: '/faculty/marks', icon: Award, end: false },
  { label: 'Calendar', to: '/faculty/calendar', icon: Calendar, end: false },
  { label: 'Profile', to: '/faculty/profile', icon: User, end: false },
]

export default function FacultySidebar(props) {
  return (
    <PortalSidebar
      {...props}
      sidebarId="faculty-sidebar"
      ariaLabel="Faculty navigation"
      portalTitle="Faculty Portal"
      navItems={FACULTY_NAV_ITEMS}
      devSwitchTarget={
        import.meta.env.DEV ? { to: '/student', label: 'Switch to Student Portal' } : null
      }
    />
  )
}
