import { Link } from 'react-router'
import { ArrowRight, Calendar } from 'lucide-react'

const HIGHLIGHT_IDS = ['mt-2-eval', 'practical-2', 'makeup-pue', 'end-term-theory']

export default function MyCalendarCard({ calendar }) {
  if (!calendar) return null

  const highlightEvents = calendar.events?.filter((event) => HIGHLIGHT_IDS.includes(event.id)) ?? []

  return (
    <article className="flex flex-col justify-between rounded-2xl border border-abes-border bg-abes-surface p-6 shadow-xs">
      <div>
        <div className="flex items-start justify-between gap-4">
          <div>
            <h3 className="text-base font-semibold text-abes-navy">My Calendar</h3>
            <p className="mt-1 text-xs text-abes-muted">
              {calendar.programLabel} • ODD Semester 2026-27 (Tentative)
            </p>
          </div>
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-abes-bg text-abes-maroon">
            <Calendar className="h-5 w-5" />
          </div>
        </div>

        <ul className="mt-4 space-y-2.5">
          {highlightEvents.map((event) => (
            <li
              key={event.id}
              className="flex items-center justify-between gap-3 rounded-xl border border-abes-border bg-abes-bg/50 px-3.5 py-2.5"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-abes-text">{event.title}</p>
                <p className="mt-0.5 text-xs text-abes-muted">{event.category}</p>
              </div>
              <span className="shrink-0 rounded-lg bg-abes-surface px-2.5 py-1 text-xs font-semibold text-abes-maroon">
                {event.date}
              </span>
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-5 flex items-center justify-between border-t border-abes-border pt-3 text-xs">
        <span className="text-abes-muted">
          {calendar.events?.length ?? 0} events • {calendar.holidays?.length ?? 0} holidays
        </span>
        <Link
          to="/student/calendar"
          className="inline-flex items-center gap-1 font-medium text-abes-maroon hover:underline"
        >
          View full calendar
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </article>
  )
}
