import { useState } from 'react'
import { Outlet } from 'react-router'
import AdminSidebar from '../components/layout/AdminSidebar'
import DashboardHeader from '../components/layout/DashboardHeader'
import { useAdminData } from '../hooks/useAdminData'

export default function AdminDashboardLayout() {
  const [mobileOpen, setMobileOpen] = useState(false)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const { previewRole } = useAdminData()

  return (
    <div className="flex h-screen overflow-hidden bg-abes-bg text-abes-text">
      <AdminSidebar
        previewRole={previewRole}
        mobileOpen={mobileOpen}
        onMobileClose={() => setMobileOpen(false)}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((prev) => !prev)}
      />

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <DashboardHeader onOpenMobileMenu={() => setMobileOpen(true)} sidebarId="admin-sidebar" />

        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
          <div className="mx-auto max-w-7xl">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  )
}
