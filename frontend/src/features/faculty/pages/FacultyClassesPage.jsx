import { useState } from 'react'
import { BookOpen, Clock, Coffee, MapPin, Users } from 'lucide-react'
import { useFacultyData } from '../../../hooks/useFacultyData'
import {
  TYPE_STYLES,
  getSlotTimingStatus,
  mergeConsecutiveSlots,
} from '../../../lib/timetableUtils'
import DemoDataBadge from '../components/DemoDataBadge'

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday']

function FacultyPeriodCard({ slot, isToday }) {
  const style = TYPE_STYLES[slot.type] || TYPE_STYLES.Theory
  const status = getSlotTimingStatus(slot.time, isToday)
  const periodLabel =
    slot.span > 1 ? `P${slot.startPeriod}–P${slot.endPeriod}` : `P${slot.startPeriod}`
  const spanClass = slot.span === 2 ? 'sm:col-span-2' : ''

  return (
    <div
      className={`flex flex-col justify-between rounded-xl bg-abes-bg/70 p-4 transition-shadow hover:shadow-xs ${style.border} ${
        status === 'live' ? 'ring-1 ring-abes-maroon/25' : ''
      } ${spanClass}`}
    >
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold text-abes-maroon">
            {periodLabel} • {slot.code}
          </span>
          <div className="flex items-center gap-1.5">
            {status === 'live' && (
              <span className="inline-flex items-center gap-1 rounded-md bg-abes-maroon px-2 py-0.5 text-[10px] font-semibold text-white">
                <span className="h-1.5 w-1.5 rounded-full bg-abes-gold" />
                Now
              </span>
            )}
            {status === 'upcoming' && (
              <span className="rounded-md bg-abes-surface px-2 py-0.5 text-[10px] font-semibold text-abes-navy">
                Upcoming
              </span>
            )}
            <span className={`rounded-md px-2 py-0.5 text-[10px] font-semibold ${style.badge}`}>
              {slot.type}
              {slot.span > 1 ? ` • ${slot.span} hrs` : ''}
            </span>
          </div>
        </div>
        <p className="mt-1.5 text-sm font-semibold text-abes-navy leading-snug">{slot.subject}</p>
      </div>

      <div className="mt-3 space-y-1 border-t border-abes-border/70 pt-2.5 text-xs text-abes-muted">
        <p className="flex items-center gap-1.5 font-medium text-abes-text">
          <Clock className="h-3.5 w-3.5 shrink-0 text-abes-maroon" />
          <span>{slot.time}</span>
        </p>
        <p className="flex items-center gap-1.5">
          <Users className="h-3.5 w-3.5 shrink-0" />
          <span>{slot.section}</span>
        </p>
        {slot.room && (
          <p className="flex items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5 shrink-0" />
            <span>{slot.room}</span>
          </p>
        )}
      </div>
    </div>
  )
}

export default function FacultyClassesPage() {
  const { data, loading, error, refresh } = useFacultyData()
  const todayName = new Date().toLocaleDateString('en-US', { weekday: 'long' })
  const defaultDay = DAYS.includes(todayName) ? todayName : 'Monday'
  const [selectedDay, setSelectedDay] = useState(defaultDay)

  if (loading) {
    return (
      <div className="rounded-2xl border border-abes-border bg-abes-surface p-8 text-sm text-abes-muted shadow-xs">
        Loading faculty timetable...
      </div>
    )
  }

  if (error || !data) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-abes-border bg-abes-surface p-8 text-sm text-abes-maroon shadow-xs">
        <span>{error || 'Unable to load faculty timetable.'}</span>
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

  const { timetable, profile, isDemoData } = data
  const scheduleByDay = timetable?.scheduleByDay ?? {}
  const visibleDays = selectedDay === 'All' ? DAYS : [selectedDay]

  return (
    <div className="space-y-5">
      <section className="rounded-2xl border border-abes-border bg-abes-surface p-5 shadow-xs">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-abes-bg text-abes-maroon">
              <BookOpen className="h-6 w-6" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xl font-semibold text-abes-navy">My Weekly Timetable</h2>
                <DemoDataBadge visible={isDemoData} />
              </div>
              <p className="text-xs text-abes-muted">
                {profile.fullName} • {profile.department}
              </p>
            </div>
          </div>

          <span className="inline-flex w-fit items-center gap-1.5 rounded-md bg-abes-bg px-2.5 py-1 text-xs font-medium text-abes-muted">
            <Coffee className="h-3.5 w-3.5 text-abes-gold" />
            Lunch Break: 1.10–2.00
          </span>
        </div>

        <div className="mt-4 flex flex-wrap gap-1.5 border-t border-abes-border pt-4">
          {DAYS.map((day) => {
            const isToday = day === todayName
            const isActive = selectedDay === day
            return (
              <button
                key={day}
                type="button"
                onClick={() => setSelectedDay(day)}
                className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-2 text-xs font-medium transition-colors ${
                  isActive
                    ? 'bg-abes-maroon text-white shadow-xs'
                    : 'bg-abes-bg text-abes-muted hover:text-abes-navy'
                }`}
              >
                <span>{day}</span>
                {isToday && (
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      isActive ? 'bg-abes-gold' : 'bg-abes-maroon'
                    }`}
                  />
                )}
              </button>
            )
          })}
          <button
            type="button"
            onClick={() => setSelectedDay('All')}
            className={`rounded-md px-3.5 py-2 text-xs font-medium transition-colors ${
              selectedDay === 'All'
                ? 'bg-abes-navy text-white shadow-xs'
                : 'bg-abes-bg text-abes-muted hover:text-abes-navy'
            }`}
          >
            All Days
          </button>
        </div>
      </section>

      <div className="space-y-5">
        {visibleDays.map((day) => {
          const slots = scheduleByDay[day] ?? []
          const morningSlots = mergeConsecutiveSlots(
            slots.filter((slot) => Number(slot.period) <= 5)
          )
          const afternoonSlots = mergeConsecutiveSlots(
            slots.filter((slot) => Number(slot.period) >= 6)
          )
          const isToday = day === todayName

          return (
            <section
              key={day}
              className="rounded-2xl border border-abes-border bg-abes-surface p-5 shadow-xs"
            >
              <div className="flex items-center justify-between border-b border-abes-border pb-3">
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-semibold text-abes-navy">{day}</h3>
                  {isToday && (
                    <span className="rounded-md bg-abes-gold/20 px-2 py-0.5 text-[11px] font-semibold text-abes-navy">
                      Today
                    </span>
                  )}
                </div>
                <span className="text-xs text-abes-muted">{slots.length} assigned periods</span>
              </div>

              {slots.length === 0 ? (
                <p className="mt-3 text-xs text-abes-muted">No classes scheduled.</p>
              ) : (
                <div className="mt-4 space-y-4">
                  {morningSlots.length > 0 && (
                    <div>
                      <p className="mb-2 text-[11px] font-semibold tracking-wider text-abes-muted uppercase">
                        Morning Session (08:50 – 1:10)
                      </p>
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        {morningSlots.map((slot) => (
                          <FacultyPeriodCard
                            key={`${day}-${slot.startPeriod}`}
                            slot={slot}
                            isToday={isToday}
                          />
                        ))}
                      </div>
                    </div>
                  )}

                  {afternoonSlots.length > 0 && (
                    <div>
                      <p className="mb-2 text-[11px] font-semibold tracking-wider text-abes-muted uppercase">
                        Afternoon Session (2:00 – 4:30)
                      </p>
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        {afternoonSlots.map((slot) => (
                          <FacultyPeriodCard
                            key={`${day}-${slot.startPeriod}`}
                            slot={slot}
                            isToday={isToday}
                          />
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </section>
          )
        })}
      </div>
    </div>
  )
}
