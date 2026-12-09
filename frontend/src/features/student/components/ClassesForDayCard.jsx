import { Link } from 'react-router'
import { ArrowRight, BookOpen, Clock, MapPin, UserCheck } from 'lucide-react'
import { TYPE_STYLES, isSlotLiveNow, mergeConsecutiveSlots } from '../../../lib/timetableUtils'

export default function ClassesForDayCard({ timetable, meta }) {
  const todayName = new Date().toLocaleDateString('en-US', { weekday: 'long' })
  const rawClasses = timetable?.scheduleByDay?.[todayName] ?? []
  const activeClasses = rawClasses.filter((item) => item.type !== 'Empty')
  const mergedClasses = mergeConsecutiveSlots(activeClasses)
  const visibleClasses = mergedClasses.slice(0, 4)

  return (
    <article className="flex flex-col justify-between rounded-2xl border border-abes-border bg-abes-surface p-6 shadow-xs">
      <div>
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-base font-semibold text-abes-navy">Classes for the Day</h3>
              <span className="rounded-full bg-abes-gold/20 px-2.5 py-0.5 text-xs font-semibold text-abes-navy">
                {todayName}
              </span>
            </div>
            <p className="mt-1 text-xs text-abes-muted">
              {meta?.section} • Group {meta?.labGroup} • {meta?.timetableEffectiveFrom}
            </p>
          </div>
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-abes-bg text-abes-maroon">
            <BookOpen className="h-5 w-5" />
          </div>
        </div>

        {mergedClasses.length === 0 ? (
          <div className="mt-5 flex flex-col items-center justify-center rounded-xl border border-dashed border-abes-border bg-abes-bg/60 px-4 py-10 text-center">
            <p className="text-sm font-medium text-abes-navy">No classes scheduled today</p>
            <p className="mt-1 text-xs text-abes-muted">
              {todayName} is a non-instructional day. View the Monday–Friday schedule for full
              details.
            </p>
          </div>
        ) : (
          <ul className="mt-4 space-y-2.5">
            {visibleClasses.map((slot) => {
              const style = TYPE_STYLES[slot.type] || TYPE_STYLES.Theory
              const live = isSlotLiveNow(slot.time, true)
              const periodLabel =
                slot.span > 1 ? `P${slot.startPeriod}–P${slot.endPeriod}` : `P${slot.startPeriod}`

              return (
                <li
                  key={`${slot.startPeriod}-${slot.code}`}
                  className={`rounded-xl border bg-abes-bg/40 px-3.5 py-2.5 transition-shadow hover:shadow-2xs ${style.border} ${
                    live ? 'border-abes-maroon ring-1 ring-abes-maroon/20' : 'border-abes-border'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-abes-maroon">
                        {periodLabel} • {slot.code}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${style.badge}`}
                      >
                        {slot.type}
                        {slot.span > 1 ? ` • ${slot.span} hrs` : ''}
                      </span>
                      {live && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-abes-maroon px-2 py-0.5 text-[10px] font-semibold text-white">
                          <span className="h-1.5 w-1.5 rounded-full bg-abes-gold" />
                          Now
                        </span>
                      )}
                    </div>
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-abes-muted">
                      <Clock className="h-3.5 w-3.5" />
                      {slot.time}
                    </span>
                  </div>

                  <p className="mt-1 text-sm font-semibold text-abes-navy">{slot.subject}</p>

                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-abes-muted">
                    {slot.faculty && (
                      <span className="inline-flex items-center gap-1">
                        <UserCheck className="h-3.5 w-3.5" />
                        {slot.faculty}
                      </span>
                    )}
                    {slot.room && (
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5" />
                        {slot.room}
                      </span>
                    )}
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </div>

      <div className="mt-5 flex items-center justify-between border-t border-abes-border pt-3 text-xs">
        <span className="text-abes-muted">
          {mergedClasses.length > 4
            ? `+${mergedClasses.length - 4} more sessions today`
            : `${mergedClasses.length} session${mergedClasses.length === 1 ? '' : 's'} today`}
        </span>
        <Link
          to="/student/classes"
          className="inline-flex items-center gap-1 font-medium text-abes-maroon hover:underline"
        >
          Full timetable
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </article>
  )
}
