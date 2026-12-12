import { useEffect } from 'react'
import { NavLink } from 'react-router'
import { ArrowLeftRight, Bell, ChevronLeft, ChevronRight, LogOut, Moon, Sun, X } from 'lucide-react'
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
  devSwitchTarget,
}) {
  const { theme, toggleTheme } = useTheme()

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
        className={`fixed inset-y-0 left-0 z-50 flex flex-col border-r border-abes-border bg-abes-surface transition-all duration-200 lg:relative lg:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        } ${collapsed ? 'w-64 lg:w-20' : 'w-64'}`}
      >
        <button
          type="button"
          onClick={onToggleCollapse}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          aria-expanded={!collapsed}
          className="hidden lg:inline-flex absolute -right-3 top-5 z-10 h-6 w-6 items-center justify-center rounded-full border border-abes-border bg-abes-surface text-abes-muted shadow-xs transition-colors hover:bg-abes-bg hover:text-abes-navy"
        >
          {collapsed ? (
            <ChevronRight className="h-3.5 w-3.5" />
          ) : (
            <ChevronLeft className="h-3.5 w-3.5" />
          )}
        </button>

        <div
          className={`flex h-16 items-center justify-between border-b border-abes-border px-4 ${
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
            className="rounded-lg p-1.5 text-abes-muted hover:bg-abes-bg hover:text-abes-text lg:hidden"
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
                      : 'text-abes-muted hover:bg-abes-bg hover:text-abes-navy'
                  } ${collapsed ? 'lg:justify-center lg:px-2' : ''}`
                }
              >
                {({ isActive }) => (
                  <>
                    <Icon
                      className={`h-5 w-5 shrink-0 ${
                        isActive ? 'text-abes-gold' : 'text-abes-muted group-hover:text-abes-navy'
                      }`}
                    />
                    <span className={collapsed ? 'lg:hidden' : ''}>{item.label}</span>
                  </>
                )}
              </NavLink>
            )
          })}
        </nav>

        <div className="space-y-2.5 border-t border-abes-border p-3">
          {import.meta.env.DEV && devSwitchTarget && (
            <NavLink
              to={devSwitchTarget.to}
              onClick={onMobileClose}
              title={collapsed ? `DEV: ${devSwitchTarget.label}` : undefined}
              className={`flex items-center gap-2 rounded-xl border border-dashed border-abes-gold/60 bg-abes-bg px-3 py-2 text-xs font-medium text-abes-navy transition-colors hover:bg-abes-gold/15 ${
                collapsed ? 'lg:justify-center lg:px-2' : ''
              }`}
            >
              <ArrowLeftRight className="h-3.5 w-3.5 shrink-0 text-abes-gold" />
              <div className={`min-w-0 ${collapsed ? 'lg:hidden' : ''}`}>
                <span className="block text-[10px] font-semibold tracking-wider text-abes-muted uppercase">
                  DEV Portal Switcher
                </span>
                <span className="block truncate">{devSwitchTarget.label}</span>
              </div>
            </NavLink>
          )}

          <div
            className={`flex items-center justify-center gap-2.5 ${collapsed ? 'lg:flex-col' : ''}`}
          >
            <button
              type="button"
              onClick={onLogout}
              aria-label="Logout"
              title="Logout"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-abes-border bg-abes-bg text-abes-maroon transition-colors hover:bg-abes-maroon hover:text-white"
            >
              <LogOut className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              title={theme === 'dark' ? 'Light Mode' : 'Dark Mode'}
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-abes-border bg-abes-surface text-abes-muted transition-colors hover:bg-abes-bg hover:text-abes-navy"
            >
              {theme === 'dark' ? (
                <Sun className="h-4 w-4 text-abes-gold" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>

            <button
              type="button"
              aria-label="Notifications"
              title="Notifications"
              className="relative inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-abes-border bg-abes-surface text-abes-muted transition-colors hover:bg-abes-bg hover:text-abes-navy"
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
