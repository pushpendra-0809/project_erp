import { Menu } from 'lucide-react'
import { useAuth } from '../../features/auth/useAuth'
import PortalSwitcher from './PortalSwitcher'

export default function DashboardHeader({ onOpenMobileMenu, sidebarId = 'student-sidebar' }) {
  const { user } = useAuth()
  const showDevSwitcher =
    import.meta.env.DEV && !user && import.meta.env.VITE_USE_LOCAL_STUDENT_DATA === 'true'

  return (
    <header
      className={`sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between border-b border-abes-border bg-abes-surface px-4 ${
        showDevSwitcher ? 'lg:justify-end lg:px-6' : 'lg:hidden'
      }`}
    >
      <div className="flex items-center gap-3 lg:hidden">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          aria-controls={sidebarId}
          className="inline-flex items-center justify-center rounded-xl border border-abes-border bg-abes-surface p-2 text-abes-text hover:bg-abes-bg"
        >
          <Menu className="h-5 w-5" />
        </button>

        <div className="flex items-center gap-2">
          <img
            src="/logo/abes-logo.png"
            alt="ABES Engineering College Logo"
            className="h-7 w-7 shrink-0 rounded-lg object-contain"
          />
          <span className="text-sm font-semibold text-abes-navy">ABES ERP</span>
        </div>
      </div>

      {showDevSwitcher && <PortalSwitcher />}
    </header>
  )
}
