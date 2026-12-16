import { Newspaper } from 'lucide-react'
import { useStudentData } from '../../hooks/useStudentData'
import AttendanceSummaryCard from './components/AttendanceSummaryCard'
import ClassesForDayCard from './components/ClassesForDayCard'
import MyCalendarCard from './components/MyCalendarCard'

export default function StudentDashboardPage() {
  const { data, loading, error, refresh } = useStudentData()

  if (loading) {
    return (
      <div className="rounded-2xl border border-abes-border bg-abes-surface p-8 text-sm text-abes-muted shadow-xs">
        Loading student dashboard...
      </div>
    )
  }

  if (error || !data) {
    return (
      <div className="flex flex-col items-start gap-3 rounded-2xl border border-abes-border bg-abes-surface p-8 text-sm text-abes-maroon shadow-xs">
        <p>{error || 'Student dashboard data is currently unavailable.'}</p>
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

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-abes-border bg-abes-surface p-6 shadow-xs">
        <div>
          <h2 className="text-xl font-semibold text-abes-navy sm:text-2xl">
            Welcome back, {data.profile?.name || 'Student'}
          </h2>
          <p className="mt-1 text-sm text-abes-muted">
            Academic overview for {data.meta.session} •{' '}
            {data.meta.semesterBadge ||
              `${data.meta.semester} • ${data.meta.section} (Group ${data.meta.labGroup})`}
          </p>
        </div>
      </section>

      <section
        aria-label="Primary dashboard sections"
        className="grid grid-cols-1 gap-6 lg:grid-cols-2"
      >
        <ClassesForDayCard timetable={data.timetable} meta={data.meta} />
        <AttendanceSummaryCard attendance={data.attendance} />
      </section>

      <section aria-label="Calendar and notices" className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <MyCalendarCard calendar={data.calendar} />

        <article className="flex flex-col justify-between rounded-2xl border border-abes-border bg-abes-surface p-6 shadow-xs">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h3 className="text-base font-semibold text-abes-navy">News & Updates</h3>
              <p className="mt-1 text-sm text-abes-muted">
                Campus announcements and department notices will appear here.
              </p>
            </div>
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-abes-bg text-abes-maroon">
              <Newspaper className="h-5 w-5" />
            </div>
          </div>

          <div className="mt-6 flex items-center justify-center rounded-xl border border-dashed border-abes-border bg-abes-bg/60 py-10">
            <span className="text-xs font-medium text-abes-muted">
              No data available — awaiting notice feed
            </span>
          </div>
        </article>
      </section>
    </div>
  )
}
