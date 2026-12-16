import { Eye } from 'lucide-react'
import { isAdminLocalMockMode } from '../../../services/adminService'
import { useAuth } from '../../auth/useAuth'
import DemoDataBadge from '../../faculty/components/DemoDataBadge'
import DepartmentScopeBadge from './DepartmentScopeBadge'

export default function AdminPageHeader({
  title,
  description,
  icon: Icon,
  previewRole,
  departmentCode,
  viewOnly = false,
  actions = null,
}) {
  const { user } = useAuth()
  const showDemoBadge = !user && isAdminLocalMockMode()

  return (
    <section className="rounded-2xl border border-abes-border bg-abes-surface p-5 shadow-xs sm:p-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-start gap-3">
          {Icon && (
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-abes-bg text-abes-maroon">
              <Icon className="h-6 w-6" />
            </div>
          )}
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xl font-semibold text-abes-navy">{title}</h2>
              <DemoDataBadge visible={showDemoBadge} />
              {viewOnly && (
                <span className="inline-flex items-center gap-1 rounded-md border border-abes-border bg-abes-bg px-2 py-0.5 text-[11px] font-semibold text-abes-navy">
                  <Eye className="h-3 w-3 text-abes-maroon" />
                  View Only
                </span>
              )}
            </div>
            {description && <p className="mt-1 text-xs text-abes-muted">{description}</p>}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <DepartmentScopeBadge previewRole={previewRole} departmentCode={departmentCode} />
          {actions}
        </div>
      </div>
    </section>
  )
}
