import { Building2, Globe } from 'lucide-react'

export default function DepartmentScopeBadge({ previewRole, departmentCode }) {
  const isDeptAdmin = previewRole === 'DEPARTMENT_ADMIN'

  return (
    <span
      className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
        isDeptAdmin ? 'text-abes-navy' : 'text-abes-maroon dark:text-rose-300'
      }`}
    >
      {isDeptAdmin ? <Building2 className="h-3.5 w-3.5" /> : <Globe className="h-3.5 w-3.5" />}
      <span>
        {isDeptAdmin
          ? `Scope: ${departmentCode || 'CSE'} Department Only`
          : 'Scope: All Departments (College-Wide)'}
      </span>
    </span>
  )
}
