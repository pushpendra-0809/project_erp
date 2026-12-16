import { Link } from 'react-router'
import { ArrowRight, BookOpen, Calendar, ClipboardCheck, Users } from 'lucide-react'
import { useFacultyData } from '../../hooks/useFacultyData'
import DemoDataBadge from './components/DemoDataBadge'
import FacultyTodayTimetableCard from './components/FacultyTodayTimetableCard'

export default function FacultyDashboardPage() {
  const { data, loading, error, refresh } = useFacultyData()

  if (loading) {
    return (
      <div className="rounded-2xl border border-abes-border bg-abes-surface p-8 text-sm text-abes-muted shadow-xs">
        Loading faculty dashboard...
      </div>
    )
  }

  if (error || !data) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-abes-border bg-abes-surface p-8 text-sm text-abes-maroon shadow-xs">
        <span>{error || 'Unable to load faculty overview.'}</span>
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

  const { profile, assignments = [], calendar, isDemoData } = data
  const upcomingEvents = (calendar?.events ?? []).slice(0, 4)

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-abes-border bg-abes-surface p-6 shadow-xs">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-xl font-semibold text-abes-navy sm:text-2xl">
              Welcome, {profile.fullName}
            </h2>
            <p className="mt-1 text-sm text-abes-muted">
              {[profile.designation, profile.department, `ID: ${profile.employeeCode}`]
                .filter(Boolean)
                .join(' • ')}
            </p>
          </div>
          <DemoDataBadge visible={isDemoData} />
        </div>
      </section>

      <FacultyTodayTimetableCard timetable={data.timetable} isDemoData={isDemoData} />

      <article className="rounded-2xl border border-abes-border bg-abes-surface p-6 shadow-xs">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h3 className="text-base font-semibold text-abes-navy">Quick Actions</h3>
            <p className="mt-1 text-xs text-abes-muted">
              Direct shortcuts to your faculty workflows
            </p>
          </div>
          <Link
            to="/faculty/profile"
            className="inline-flex items-center gap-1 text-xs font-medium text-abes-maroon hover:underline"
          >
            Faculty Profile
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Link
            to="/faculty/classes"
            className="flex items-center justify-between rounded-xl bg-abes-bg/70 px-4 py-3 text-xs font-semibold text-abes-navy transition-colors hover:bg-abes-border/50"
          >
            <span className="inline-flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-abes-maroon" />
              My Classes
            </span>
            <ArrowRight className="h-3.5 w-3.5 text-abes-muted" />
          </Link>
          <Link
            to="/faculty/students"
            className="flex items-center justify-between rounded-xl bg-abes-bg/70 px-4 py-3 text-xs font-semibold text-abes-navy transition-colors hover:bg-abes-border/50"
          >
            <span className="inline-flex items-center gap-2">
              <Users className="h-4 w-4 text-abes-maroon" />
              My Students
            </span>
            <ArrowRight className="h-3.5 w-3.5 text-abes-muted" />
          </Link>
          <Link
            to="/faculty/attendance"
            className="flex items-center justify-between rounded-xl bg-abes-bg/70 px-4 py-3 text-xs font-semibold text-abes-navy transition-colors hover:bg-abes-border/50"
          >
            <span className="inline-flex items-center gap-2">
              <ClipboardCheck className="h-4 w-4 text-abes-maroon" />
              Attendance
            </span>
            <ArrowRight className="h-3.5 w-3.5 text-abes-muted" />
          </Link>
          <Link
            to="/faculty/calendar"
            className="flex items-center justify-between rounded-xl bg-abes-bg/70 px-4 py-3 text-xs font-semibold text-abes-navy transition-colors hover:bg-abes-border/50"
          >
            <span className="inline-flex items-center gap-2">
              <Calendar className="h-4 w-4 text-abes-maroon" />
              Academic Calendar
            </span>
            <ArrowRight className="h-3.5 w-3.5 text-abes-muted" />
          </Link>
        </div>
      </article>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <article className="flex flex-col justify-between rounded-2xl border border-abes-border bg-abes-surface p-6 shadow-xs">
          <div>
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="text-base font-semibold text-abes-navy">Assigned Subjects</h3>
                <p className="mt-1 text-xs text-abes-muted">
                  Active teaching assignments across sections
                </p>
              </div>
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-abes-bg text-abes-maroon">
                <BookOpen className="h-5 w-5" />
              </div>
            </div>

            <ul className="mt-4 space-y-2.5">
              {assignments.map((item) => (
                <li
                  key={item.id}
                  className="flex items-center justify-between gap-3 rounded-xl bg-abes-bg/70 px-3.5 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-abes-maroon">
                      {item.subjectCode} • {item.section}
                      {item.group && item.group !== 'All' ? ` (${item.group})` : ''}
                    </p>
                    <p className="truncate text-sm font-medium text-abes-navy">
                      {item.subjectName}
                    </p>
                  </div>
                  {item.type && (
                    <span className="shrink-0 rounded-md bg-abes-surface px-2.5 py-0.5 text-[11px] font-semibold text-abes-navy">
                      {item.type}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </div>

          <div className="mt-5 flex items-center justify-between border-t border-abes-border pt-3 text-xs">
            <span className="text-abes-muted">{assignments.length} active assignments</span>
            <Link
              to="/faculty/students"
              className="inline-flex items-center gap-1 font-medium text-abes-maroon hover:underline"
            >
              View My Students
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </article>

        <article className="flex flex-col justify-between rounded-2xl border border-abes-border bg-abes-surface p-6 shadow-xs">
          <div>
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="text-base font-semibold text-abes-navy">Academic Calendar</h3>
                <p className="mt-1 text-xs text-abes-muted">{calendar?.title}</p>
              </div>
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-abes-bg text-abes-maroon">
                <Calendar className="h-5 w-5" />
              </div>
            </div>

            <ul className="mt-4 space-y-2.5">
              {upcomingEvents.map((event) => (
                <li
                  key={event.id}
                  className="flex items-center justify-between gap-3 rounded-xl bg-abes-bg/70 px-3.5 py-2.5"
                >
                  <span className="truncate text-xs font-medium text-abes-navy">{event.title}</span>
                  <span className="shrink-0 text-xs font-semibold text-abes-maroon">
                    {event.date}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <div className="mt-5 flex items-center justify-between border-t border-abes-border pt-3 text-xs">
            <span className="text-abes-muted">
              {calendar?.events?.length ?? 0} events • {calendar?.holidays?.length ?? 0} holidays
            </span>
            <Link
              to="/faculty/calendar"
              className="inline-flex items-center gap-1 font-medium text-abes-maroon hover:underline"
            >
              View Full Calendar
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </article>
      </div>
    </div>
  )
}
