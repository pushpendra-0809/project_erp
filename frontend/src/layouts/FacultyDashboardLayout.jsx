import { useState } from 'react'
import { Outlet } from 'react-router'
import DashboardHeader from '../components/layout/DashboardHeader'
import FacultySidebar from '../components/layout/FacultySidebar'

export default function FacultyDashboardLayout() {
  const [mobileOpen, setMobileOpen] = useState(false)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)

  return (
    <div className="flex h-screen overflow-hidden bg-abes-bg text-abes-text">
      <FacultySidebar
        mobileOpen={mobileOpen}
        onMobileClose={() => setMobileOpen(false)}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((prev) => !prev)}
      />

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <DashboardHeader onOpenMobileMenu={() => setMobileOpen(true)} sidebarId="faculty-sidebar" />

        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
          <div className="mx-auto max-w-7xl">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  )
}
