import {
  BookOpen,
  Briefcase,
  Building2,
  ClipboardList,
  Layers,
  UserCheck,
  Users,
} from 'lucide-react'
import { useAdminData } from '../../hooks/useAdminData'
import DemoDataBadge from '../faculty/components/DemoDataBadge'
import DepartmentScopeBadge from './components/DepartmentScopeBadge'

export default function AdminDashboardPage() {
  const { data, previewRole, loading, error, refresh } = useAdminData()

  if (loading) {
    return (
      <div className="rounded-2xl border border-abes-border bg-abes-surface p-8 text-sm text-abes-muted shadow-xs">
        Loading admin dashboard...
      </div>
    )
  }

  if (error || !data) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-abes-border bg-abes-surface p-8 text-sm text-abes-maroon shadow-xs">
        <span>{error || 'Unable to load admin overview.'}</span>
        <button
          type="button"
          onClick={() => refresh()}
          className="rounded-md bg-abes-maroon px-3.5 py-1.5 text-xs font-semibold text-white hover:opacity-90"
        >
          Retry
        </button>
      </div>
    )
  }

  const {
    identity,
    totals,
    departments = [],
    pendingTasks = [],
    attendanceOverview,
    recentActivity = [],
    activeSession,
    isDemoData,
  } = data
  const isDeptAdmin = previewRole === 'DEPARTMENT_ADMIN'

  const summaryCards = [
    {
      label: isDeptAdmin ? 'Assigned Department' : 'Total Departments',
      value: isDeptAdmin ? identity.departmentCode : totals.departments,
      icon: Building2,
    },
    {
      label: isDeptAdmin ? 'Department Students' : 'Total Students',
      value: totals.students,
      icon: Users,
    },
    {
      label: isDeptAdmin ? 'Department Faculty' : 'Total Faculty',
      value: totals.faculty,
      icon: UserCheck,
    },
    {
      label: 'Active Classes',
      value: totals.activeClasses,
      icon: Layers,
    },
    {
      label: 'Active Subjects',
      value: totals.activeSubjects ?? 0,
      icon: BookOpen,
    },
    {
      label: 'Active Allocations',
      value: totals.activeAllocations ?? 0,
      icon: Briefcase,
    },
    {
      label: 'Pending Admin Tasks',
      value: totals.pendingTasks,
      icon: ClipboardList,
    },
  ]

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-abes-border bg-abes-surface p-6 shadow-xs">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xl font-semibold text-abes-navy sm:text-2xl">
                Welcome, {identity.fullName}
              </h2>
              <DemoDataBadge visible={isDemoData} />
            </div>
            <p className="mt-1 text-sm text-abes-muted">
              {identity.roleLabel} • {identity.departmentName} • Session {activeSession}
            </p>
          </div>

          <DepartmentScopeBadge
            previewRole={previewRole}
            departmentCode={identity.departmentCode}
          />
        </div>
      </section>

      <section
        aria-label="Administrative summary metrics"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        {summaryCards.map((card) => {
          const CardIcon = card.icon
          return (
            <article
              key={card.label}
              className="rounded-2xl border border-abes-border bg-abes-surface p-5 shadow-xs"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-abes-muted">{card.label}</span>
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-abes-bg text-abes-maroon">
                  <CardIcon className="h-4 w-4" />
                </div>
              </div>
              <p className="mt-3 text-2xl font-bold text-abes-navy">{card.value}</p>
            </article>
          )
        })}
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <section className="overflow-hidden rounded-2xl border border-abes-border bg-abes-surface shadow-xs lg:col-span-2">
          <div className="border-b border-abes-border px-6 py-4">
            <h3 className="text-base font-semibold text-abes-navy">
              {isDeptAdmin
                ? `${identity.departmentCode} Department Overview`
                : 'College-Wide Department Overview'}
            </h3>
            <p className="mt-0.5 text-xs text-abes-muted">
              {isDemoData
                ? `Synthetic Phase 1 snapshot scoped to ${identity.roleLabel}`
                : `Live backend overview scoped to ${identity.roleLabel}`}
            </p>
          </div>
          {isDemoData ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[520px] text-left text-sm">
                <thead className="bg-abes-bg text-xs font-semibold text-abes-navy uppercase">
                  <tr>
                    <th className="px-6 py-3">Department</th>
                    <th className="px-4 py-3">Branch</th>
                    <th className="px-4 py-3 text-right">Students</th>
                    <th className="px-4 py-3 text-right">Faculty</th>
                    <th className="px-6 py-3 text-right">Classes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-abes-border">
                  {departments.map((dept) => (
                    <tr key={dept.code} className="hover:bg-abes-bg/40">
                      <td className="px-6 py-3">
                        <span className="font-semibold text-abes-maroon">{dept.code}</span>
                        <span className="ml-2 text-xs text-abes-muted">{dept.name}</span>
                      </td>
                      <td className="px-4 py-3 text-xs text-abes-text">{dept.branch}</td>
                      <td className="px-4 py-3 text-right font-semibold text-abes-navy">
                        {dept.studentsCount}
                      </td>
                      <td className="px-4 py-3 text-right text-abes-text">{dept.facultyCount}</td>
                      <td className="px-6 py-3 text-right text-abes-text">{dept.activeClasses}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-4 p-6 sm:grid-cols-4">
              <div className="rounded-xl bg-abes-bg/70 p-4">
                <p className="text-xs text-abes-muted">Active Students</p>
                <p className="mt-1 text-xl font-bold text-abes-navy">
                  {totals.activeStudents ?? 0}
                </p>
              </div>
              <div className="rounded-xl bg-abes-bg/70 p-4">
                <p className="text-xs text-abes-muted">Inactive Students</p>
                <p className="mt-1 text-xl font-bold text-abes-navy">
                  {totals.inactiveStudents ?? 0}
                </p>
              </div>
              <div className="rounded-xl bg-abes-bg/70 p-4">
                <p className="text-xs text-abes-muted">Attendance Avg</p>
                <p className="mt-1 text-xl font-bold text-abes-navy">
                  {attendanceOverview?.averagePercentage ?? 0}%
                </p>
              </div>
              <div className="rounded-xl bg-abes-bg/70 p-4">
                <p className="text-xs text-abes-muted">Attendance Records</p>
                <p className="mt-1 text-xl font-bold text-abes-navy">
                  {attendanceOverview?.totalRecords ?? 0}
                </p>
              </div>
            </div>
          )}
        </section>

        <section className="rounded-2xl border border-abes-border bg-abes-surface p-6 shadow-xs">
          <h3 className="text-base font-semibold text-abes-navy">
            {isDemoData ? 'Pending Administrative Tasks' : 'Recent Administrative Activity'}
          </h3>
          <p className="mt-0.5 text-xs text-abes-muted">
            {isDemoData
              ? 'Action items visible under your current role scope'
              : 'Audited actions visible under your current role scope'}
          </p>
          {isDemoData ? (
            <ul className="mt-4 space-y-2.5">
              {pendingTasks.map((task) => (
                <li key={task.id} className="rounded-xl bg-abes-bg/70 px-3.5 py-3">
                  <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-abes-maroon">
                    <span>{task.departmentCode}</span>
                    <span className="text-abes-muted">{task.category}</span>
                  </div>
                  <p className="mt-1 text-xs font-medium text-abes-navy">{task.title}</p>
                </li>
              ))}
            </ul>
          ) : recentActivity.length === 0 ? (
            <p className="mt-4 text-xs text-abes-muted">No recent administrative activity.</p>
          ) : (
            <ul className="mt-4 space-y-2.5">
              {recentActivity.slice(0, 6).map((item) => (
                <li key={item.id} className="rounded-xl bg-abes-bg/70 px-3.5 py-3">
                  <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-abes-maroon">
                    <span>{item.action}</span>
                    <span className="text-abes-muted">{item.resource}</span>
                  </div>
                  <p className="mt-1 text-xs font-medium text-abes-navy">
                    {item.actor?.email || 'System'} •{' '}
                    {item.createdAt ? new Date(item.createdAt).toLocaleString() : ''}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  )
}
