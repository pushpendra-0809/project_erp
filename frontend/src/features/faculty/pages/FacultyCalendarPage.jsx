import { useState } from 'react'
import { Calendar, Info } from 'lucide-react'
import { useFacultyData } from '../../../hooks/useFacultyData'
import DemoDataBadge from '../components/DemoDataBadge'

const EVENT_GROUPS = [
  { label: 'Exams & Practicals', categories: ['Exam', 'Practical'] },
  { label: 'Assessments & Evaluations', categories: ['Assessment', 'Evaluation'] },
  { label: 'Semester Milestones', categories: ['Academic'] },
]

export default function FacultyCalendarPage() {
  const { data, loading, error, refresh } = useFacultyData()
  const [selectedCategory, setSelectedCategory] = useState('All')

  if (loading) {
    return (
      <div className="rounded-2xl border border-abes-border bg-abes-surface p-8 text-sm text-abes-muted shadow-xs">
        Loading academic calendar...
      </div>
    )
  }

  if (error || !data) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-abes-border bg-abes-surface p-8 text-sm text-abes-maroon shadow-xs">
        <span>{error || 'Unable to load academic calendar.'}</span>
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

  const { calendar, isDemoData } = data
  const events = calendar?.events ?? []
  const holidays = calendar?.holidays ?? []
  const categories = [
    'All',
    ...Array.from(new Set(events.map((event) => event.category).filter(Boolean))),
  ]
  const activeCategory = categories.includes(selectedCategory) ? selectedCategory : 'All'
  const filteredEvents =
    activeCategory === 'All'
      ? events
      : events.filter(
          (event) => String(event.category || '').toLowerCase() === activeCategory.toLowerCase()
        )

  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-abes-border bg-abes-surface p-5 shadow-xs">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-abes-bg text-abes-maroon">
              <Calendar className="h-5 w-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-semibold text-abes-navy">Academic Calendar</h2>
                <DemoDataBadge visible={isDemoData} />
              </div>
              <p className="text-xs text-abes-muted">
                {calendar.programLabel} • {calendar.title} • w.e.f. {calendar.effectiveFrom}
              </p>
            </div>
          </div>

          {calendar.attendanceRule && (
            <div className="flex items-center gap-2 rounded-xl border border-abes-gold/40 bg-abes-bg px-3 py-2 text-xs text-abes-navy">
              <Info className="h-4 w-4 shrink-0 text-abes-gold" />
              <span>{calendar.attendanceRule}</span>
            </div>
          )}
        </div>
      </section>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <section className="rounded-2xl border border-abes-border bg-abes-surface p-5 shadow-xs lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-abes-border pb-3">
            <h3 className="text-sm font-semibold text-abes-navy">
              Academic Schedule ({filteredEvents.length})
            </h3>
            <div className="flex flex-wrap gap-1.5">
              {categories.map((category) => (
                <button
                  key={category}
                  type="button"
                  onClick={() => setSelectedCategory(category)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                    activeCategory === category
                      ? 'bg-abes-maroon text-white'
                      : 'bg-abes-bg text-abes-muted hover:text-abes-navy'
                  }`}
                >
                  {category}
                </button>
              ))}
            </div>
          </div>

          {activeCategory === 'All' ? (
            <div className="mt-4 space-y-5">
              {EVENT_GROUPS.map((group) => {
                const groupEvents = events.filter((event) =>
                  group.categories.includes(event.category)
                )
                if (groupEvents.length === 0) return null
                return (
                  <div key={group.label}>
                    <h4 className="mb-1.5 text-[11px] font-semibold tracking-wider text-abes-muted uppercase">
                      {group.label}
                    </h4>
                    <ul className="divide-y divide-abes-border rounded-xl border border-abes-border bg-abes-bg/30 px-3.5">
                      {groupEvents.map((event) => (
                        <li
                          key={event.id}
                          className="flex items-center justify-between gap-3 py-2 text-xs"
                        >
                          <span className="font-medium text-abes-text">{event.title}</span>
                          <span className="shrink-0 font-semibold text-abes-maroon">
                            {event.date || event.dateLabel}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )
              })}
              {(() => {
                const groupedCats = new Set(EVENT_GROUPS.flatMap((g) => g.categories))
                const ungrouped = events.filter((event) => !groupedCats.has(event.category))
                if (ungrouped.length === 0) return null
                return (
                  <div>
                    <h4 className="mb-1.5 text-[11px] font-semibold tracking-wider text-abes-muted uppercase">
                      Other Academic Events
                    </h4>
                    <ul className="divide-y divide-abes-border rounded-xl border border-abes-border bg-abes-bg/30 px-3.5">
                      {ungrouped.map((event) => (
                        <li
                          key={event.id}
                          className="flex items-center justify-between gap-3 py-2 text-xs"
                        >
                          <span className="font-medium text-abes-text">{event.title}</span>
                          <span className="shrink-0 font-semibold text-abes-maroon">
                            {event.date || event.dateLabel}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )
              })()}
            </div>
          ) : (
            <ul className="mt-3 divide-y divide-abes-border">
              {filteredEvents.map((event) => (
                <li
                  key={event.id}
                  className="flex items-center justify-between gap-3 py-2.5 text-xs"
                >
                  <span className="font-medium text-abes-text">{event.title}</span>
                  <span className="shrink-0 font-semibold text-abes-maroon">
                    {event.date || event.dateLabel}
                  </span>
                </li>
              ))}
            </ul>
          )}

          <p className="mt-4 text-[11px] text-abes-muted">* {calendar.tentativeNote}</p>
        </section>

        <section className="rounded-2xl border border-abes-border bg-abes-surface p-5 shadow-xs lg:col-span-4">
          <div className="border-b border-abes-border pb-3">
            <h3 className="text-sm font-semibold text-abes-navy">Holidays ({holidays.length})</h3>
          </div>
          <ul className="mt-3 divide-y divide-abes-border">
            {holidays.map((holiday) => (
              <li
                key={`${holiday.name}-${holiday.date}`}
                className="flex items-center justify-between gap-2 py-2 text-xs"
              >
                <span className="font-medium text-abes-text">{holiday.name}</span>
                <span className="shrink-0 font-semibold text-abes-maroon">{holiday.date}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  )
}
