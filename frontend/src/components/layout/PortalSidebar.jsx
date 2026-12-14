import { useEffect } from 'react'
import { NavLink, useNavigate } from 'react-router'
import { Bell, ChevronLeft, ChevronRight, LogOut, Moon, Sun, X } from 'lucide-react'
import { useAuth } from '../../features/auth/useAuth'
import { useTheme } from '../../hooks/useTheme'

export default function PortalSidebar({
  sidebarId,
  ariaLabel,
  portalTitle,
  navItems,
  mobileOpen,
  onMobileClose,
  collapsed,
  onToggleCollapse,
  onLogout,
}) {
  const { theme, toggleTheme } = useTheme()
  const { logout } = useAuth()
  const navigate = useNavigate()

  const handleLogout = async () => {
    try {
      if (onLogout) {
        await onLogout()
      } else {
        await logout()
      }
    } finally {
      navigate('/login', { replace: true })
    }
  }

  useEffect(() => {
    if (!mobileOpen) return undefined
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        onMobileClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [mobileOpen, onMobileClose])

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-abes-navy/30 backdrop-blur-[1px] lg:hidden"
          onClick={onMobileClose}
          aria-hidden="true"
        />
      )}

      <aside
        id={sidebarId}
        aria-label={ariaLabel}
        className={`fixed inset-y-0 left-0 z-50 flex flex-col border-r border-abes-sidebar-border bg-abes-sidebar transition-all duration-200 lg:relative lg:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        } ${collapsed ? 'w-64 lg:w-20' : 'w-64'}`}
      >
        <button
          type="button"
          onClick={onToggleCollapse}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          aria-expanded={!collapsed}
          className="hidden lg:inline-flex absolute -right-3 top-5 z-10 h-6 w-6 items-center justify-center rounded-md border border-abes-sidebar-border bg-abes-sidebar-brand text-abes-sidebar-text shadow-xs transition-colors hover:bg-abes-sidebar-hover hover:text-abes-navy"
        >
          {collapsed ? (
            <ChevronRight className="h-3.5 w-3.5" />
          ) : (
            <ChevronLeft className="h-3.5 w-3.5" />
          )}
        </button>

        <div
          className={`flex h-16 items-center justify-between border-b border-abes-sidebar-border bg-abes-sidebar-brand px-4 ${
            collapsed ? 'lg:justify-center lg:px-2' : ''
          }`}
        >
          <div className="flex items-center gap-3 overflow-hidden">
            <img
              src="/logo/abes-logo.png"
              alt="ABES Engineering College Logo"
              className="h-10 w-10 shrink-0 rounded-xl object-contain"
            />
            <div className={`min-w-0 ${collapsed ? 'lg:hidden' : ''}`}>
              <p className="truncate text-sm font-semibold tracking-tight text-abes-navy">
                ABES ERP
              </p>
              <p className="truncate text-xs text-abes-muted">{portalTitle}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onMobileClose}
            aria-label="Close navigation menu"
            className="rounded-lg p-1.5 text-abes-sidebar-text hover:bg-abes-sidebar-hover hover:text-abes-navy lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-1.5 overflow-y-auto px-3 py-4" aria-label="Main menu">
          {navItems.map((item) => {
            const Icon = item.icon
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={onMobileClose}
                title={collapsed ? item.label : undefined}
                className={({ isActive }) =>
                  `group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-abes-maroon text-white shadow-xs'
                      : 'text-abes-sidebar-text hover:bg-abes-sidebar-hover hover:text-abes-navy'
                  } ${collapsed ? 'lg:justify-center lg:px-2' : ''}`
                }
              >
                {({ isActive }) => (
                  <>
                    <Icon
                      className={`h-5 w-5 shrink-0 transition-colors ${
                        isActive
                          ? 'text-abes-sidebar-accent'
                          : 'text-abes-sidebar-text/80 group-hover:text-abes-navy'
                      }`}
                    />
                    <span className={collapsed ? 'lg:hidden' : ''}>{item.label}</span>
                  </>
                )}
              </NavLink>
            )
          })}
        </nav>

        <div className="space-y-2.5 border-t border-abes-sidebar-border p-3">
          <div
            className={`flex items-center justify-center gap-2.5 ${collapsed ? 'lg:flex-col' : ''}`}
          >
            <button
              type="button"
              onClick={handleLogout}
              aria-label="Logout"
              title="Logout"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-abes-sidebar-border bg-abes-sidebar-brand text-abes-maroon transition-colors hover:bg-abes-maroon hover:text-white"
            >
              <LogOut className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              title={theme === 'dark' ? 'Light Mode' : 'Dark Mode'}
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-abes-sidebar-border bg-abes-sidebar-brand text-abes-sidebar-text transition-colors hover:bg-abes-sidebar-hover hover:text-abes-navy"
            >
              {theme === 'dark' ? (
                <Sun className="h-4 w-4 text-abes-sidebar-accent" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>

            <button
              type="button"
              aria-label="Notifications"
              title="Notifications"
              className="relative inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-abes-sidebar-border bg-abes-sidebar-brand text-abes-sidebar-text transition-colors hover:bg-abes-sidebar-hover hover:text-abes-navy"
            >
              <Bell className="h-4 w-4" />
              <span className="absolute top-2.5 right-2.5 h-2 w-2 rounded-full bg-abes-maroon" />
            </button>
          </div>
        </div>
      </aside>
    </>
  )
}
