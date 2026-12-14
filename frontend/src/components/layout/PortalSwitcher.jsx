import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { useAuth } from '../../features/auth/useAuth'
import {
  ArrowLeftRight,
  Check,
  ChevronDown,
  GraduationCap,
  ShieldCheck,
  UserCheck,
} from 'lucide-react'

const PORTAL_OPTIONS = [
  {
    id: 'student',
    label: 'Student Portal',
    to: '/student',
    prefix: '/student',
    icon: GraduationCap,
  },
  {
    id: 'faculty',
    label: 'Teacher Portal',
    to: '/faculty',
    prefix: '/faculty',
    icon: UserCheck,
  },
  {
    id: 'admin',
    label: 'Admin Portal',
    to: '/admin',
    prefix: '/admin',
    icon: ShieldCheck,
  },
]

export default function PortalSwitcher() {
  const { user } = useAuth()
  const [open, setOpen] = useState(false)
  const containerRef = useRef(null)
  const location = useLocation()
  const navigate = useNavigate()

  useEffect(() => {
    if (!open) return undefined

    const handleClickOutside = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setOpen(false)
      }
    }
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setOpen(false)
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [open])

  if (!import.meta.env.DEV || user || import.meta.env.VITE_USE_LOCAL_STUDENT_DATA !== 'true') {
    return null
  }

  const activePortal =
    PORTAL_OPTIONS.find((item) => location.pathname.startsWith(item.prefix)) || PORTAL_OPTIONS[0]
  const ActiveIcon = activePortal.icon

  const handleSelect = (portal) => {
    setOpen(false)
    navigate(portal.to)
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label="Switch Portal"
        className="inline-flex items-center gap-2 rounded-md border border-abes-border bg-abes-bg px-3 py-1.5 text-xs font-semibold text-abes-navy transition-colors hover:bg-abes-border/40"
      >
        <ArrowLeftRight className="h-3.5 w-3.5 shrink-0 text-abes-maroon" />
        <span className="hidden sm:inline">Switch Portal:</span>
        <span className="inline-flex items-center gap-1 text-abes-maroon dark:text-rose-300">
          <ActiveIcon className="h-3.5 w-3.5 shrink-0" />
          <span>{activePortal.label}</span>
        </span>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 text-abes-muted transition-transform ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open && (
        <div
          role="menu"
          aria-label="Portal options"
          className="absolute right-0 z-50 mt-2 w-52 rounded-xl border border-abes-border bg-abes-surface p-1.5 shadow-lg"
        >
          <p className="px-2.5 py-1 text-[10px] font-semibold tracking-wider text-abes-muted uppercase">
            DEV Portal Switcher
          </p>
          {PORTAL_OPTIONS.map((portal) => {
            const Icon = portal.icon
            const isActive = portal.id === activePortal.id
            return (
              <button
                key={portal.id}
                type="button"
                role="menuitem"
                onClick={() => handleSelect(portal)}
                className={`flex w-full items-center justify-between rounded-md px-2.5 py-2 text-left text-xs font-semibold transition-colors ${
                  isActive ? 'bg-abes-maroon text-white' : 'text-abes-navy hover:bg-abes-bg'
                }`}
              >
                <span className="inline-flex items-center gap-2">
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{portal.label}</span>
                </span>
                {isActive && <Check className="h-3.5 w-3.5 shrink-0" />}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
