import { useState } from 'react'
import { Search, Users } from 'lucide-react'
import { useFacultyData } from '../../../hooks/useFacultyData'
import DemoDataBadge from '../components/DemoDataBadge'

export default function FacultyStudentsPage() {
  const { data, loading, error, refresh } = useFacultyData()
  const [selectedAssignment, setSelectedAssignment] = useState('')
  const [searchQuery, setSearchQuery] = useState('')

  if (loading) {
    return (
      <div className="rounded-2xl border border-abes-border bg-abes-surface p-8 text-sm text-abes-muted shadow-xs">
        Loading assigned students...
      </div>
    )
  }

  if (error || !data) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-abes-border bg-abes-surface p-8 text-sm text-abes-maroon shadow-xs">
        <span>{error || 'Unable to load assigned students.'}</span>
        <button
          type="button"
          onClick={refresh}
          className="rounded-md bg-abes-maroon px-3.5 py-1.5 text-xs font-semibold text-white hover:opacity-90"
        >
          Retry
        </button>
      </div>
    )
  }

  const { assignments = [], rosters = {}, isDemoData } = data
  const activeAssignment = selectedAssignment

  const rows = activeAssignment
    ? assignments
        .filter(
          (assignment) => `${assignment.section}::${assignment.subjectCode}` === activeAssignment
        )
        .flatMap((assignment) => {
          const key = `${assignment.section}::${assignment.subjectCode}`
          const students = rosters[key] ?? []
          return students.map((student) => ({
            ...student,
            assignmentKey: key,
            section: assignment.section,
            subjectCode: assignment.subjectCode,
            subjectName: assignment.subjectName,
          }))
        })
    : []

  const query = searchQuery.trim().toLowerCase()
  const filteredRows = rows.filter((row) => {
    const matchesQuery =
      !query ||
      row.fullName.toLowerCase().includes(query) ||
      row.rollNumber.toLowerCase().includes(query) ||
      row.section.toLowerCase().includes(query)
    return matchesQuery
  })

  return (
    <div className="space-y-5">
      <section className="rounded-2xl border border-abes-border bg-abes-surface p-5 shadow-xs">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-abes-bg text-abes-maroon">
              <Users className="h-6 w-6" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xl font-semibold text-abes-navy">My Students</h2>
                <DemoDataBadge visible={isDemoData} />
              </div>
              <p className="text-xs text-abes-muted">
                Students enrolled in your assigned sections and subjects
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-abes-muted" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search roll no or name..."
                aria-label="Search students"
                className="w-56 rounded-xl border border-abes-border bg-abes-bg py-2 pr-3 pl-9 text-xs text-abes-text placeholder:text-abes-muted focus:border-abes-maroon focus:outline-none"
              />
            </div>

            <select
              aria-label="Filter by section and subject"
              value={activeAssignment}
              onChange={(e) => setSelectedAssignment(e.target.value)}
              className="rounded-xl border border-abes-border bg-abes-bg px-3 py-2 text-xs font-medium text-abes-navy focus:border-abes-maroon focus:outline-none"
            >
              <option value="">Select Class</option>
              {assignments.map((a) => {
                const key = `${a.section}::${a.subjectCode}`
                return (
                  <option key={a.id} value={key}>
                    {a.section} • {a.subjectCode}
                  </option>
                )
              })}
            </select>
          </div>
        </div>
      </section>

      {!activeAssignment ? (
        <section className="rounded-2xl border border-abes-border bg-abes-surface p-10 text-center text-sm text-abes-muted shadow-xs">
          Please select a class from the dropdown above to view students.
        </section>
      ) : (
        <section className="overflow-hidden rounded-2xl border border-abes-border bg-abes-surface shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="bg-abes-bg text-xs font-semibold text-abes-navy uppercase">
                <tr>
                  <th className="px-6 py-3">Roll Number</th>
                  <th className="px-4 py-3">Student Name</th>
                  <th className="px-4 py-3">Section</th>
                  <th className="px-4 py-3">Subject</th>
                  <th className="px-6 py-3 text-right">Attendance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-abes-border">
                {filteredRows.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-6 py-10 text-center text-xs text-abes-muted">
                      No matching students found.
                    </td>
                  </tr>
                ) : (
                  filteredRows.map((row) => {
                    const pct =
                      row.attendance?.total > 0
                        ? ((row.attendance.present / row.attendance.total) * 100).toFixed(1)
                        : '0.0'
                    return (
                      <tr
                        key={`${row.assignmentKey}-${row.rollNumber}`}
                        className="hover:bg-abes-bg/40"
                      >
                        <td className="px-6 py-3 font-medium text-abes-maroon">{row.rollNumber}</td>
                        <td className="px-4 py-3 font-medium text-abes-text">{row.fullName}</td>
                        <td className="px-4 py-3 text-abes-muted">{row.section}</td>
                        <td className="px-4 py-3 text-abes-muted">
                          {row.subjectCode} — {row.subjectName}
                        </td>
                        <td className="px-6 py-3 text-right font-semibold text-abes-navy">
                          {pct}% ({row.attendance?.present ?? 0}/{row.attendance?.total ?? 0})
                        </td>
                      </tr>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  )
}
