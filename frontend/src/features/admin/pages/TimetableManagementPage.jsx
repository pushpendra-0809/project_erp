import { useMemo, useState } from 'react'
import {
  Archive,
  CalendarClock,
  CheckCircle2,
  Edit3,
  FileText,
  Layers,
  Plus,
  Send,
} from 'lucide-react'
import { useAdminData } from '../../../hooks/useAdminData'
import AdminFilterBar from '../components/AdminFilterBar'
import AdminPageHeader from '../components/AdminPageHeader'
import ConfirmActionModal from '../components/ConfirmActionModal'
import TimetableSlotModal from '../components/TimetableSlotModal'

const DAYS = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT']
const DAY_LABELS = {
  MON: 'Monday',
  TUE: 'Tuesday',
  WED: 'Wednesday',
  THU: 'Thursday',
  FRI: 'Friday',
  SAT: 'Saturday',
}

export default function TimetableManagementPage() {
  const {
    data,
    departments,
    branches,
    academicSessions,
    classes,
    groups,
    subjects,
    faculty,
    facultyAllocations,
    timetableSlots,
    timetableVersions,
    previewRole,
    loading,
    error,
    createTimetableSlot,
    updateTimetableSlot,
    setTimetableSlotStatus,
    publishTimetable,
  } = useAdminData()

  const isSuperAdmin = previewRole === 'SUPER_ADMIN'
  const departmentCode = data?.identity?.departmentCode || (isSuperAdmin ? 'ALL' : 'CSE')

  const [search, setSearch] = useState('')
  const [viewMode, setViewMode] = useState('WEEKLY')
  const [sessionFilter, setSessionFilter] = useState('ALL')
  const [departmentFilter, setDepartmentFilter] = useState('ALL')
  const [classFilter, setClassFilter] = useState('ALL')
  const [dayFilter, setDayFilter] = useState('ALL')
  const [statusFilter, setStatusFilter] = useState('ACTIVE_AND_DRAFT')

  const [slotModal, setSlotModal] = useState(null)
  const [publishConfirm, setPublishConfirm] = useState(false)
  const [archiveTarget, setArchiveTarget] = useState(null)
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState({ type: '', text: '' })

  const deptMap = useMemo(() => new Map(departments.map((d) => [d.id, d])), [departments])
  const classMap = useMemo(() => new Map(classes.map((c) => [c.id, c])), [classes])
  const groupMap = useMemo(() => new Map(groups.map((g) => [g.id, g])), [groups])
  const subjectMap = useMemo(() => new Map(subjects.map((s) => [s.id, s])), [subjects])
  const facultyMap = useMemo(() => new Map(faculty.map((f) => [f.id, f])), [faculty])
  const sessionMap = useMemo(
    () => new Map(academicSessions.map((s) => [s.id, s])),
    [academicSessions]
  )

  const filteredSlots = useMemo(() => {
    const q = search.trim().toLowerCase()
    return timetableSlots
      .filter((slot) => {
        if (sessionFilter !== 'ALL' && slot.sessionId !== sessionFilter) return false
        if (isSuperAdmin && departmentFilter !== 'ALL' && slot.departmentId !== departmentFilter) {
          return false
        }
        if (classFilter !== 'ALL' && slot.classId !== classFilter) return false
        if (dayFilter !== 'ALL' && slot.dayOfWeek !== dayFilter) return false
        if (statusFilter === 'ACTIVE_AND_DRAFT' && slot.status === 'ARCHIVED') return false
        if (statusFilter === 'PUBLISHED' && slot.status !== 'PUBLISHED') return false
        if (statusFilter === 'DRAFT' && slot.status !== 'DRAFT') return false
        if (statusFilter === 'ARCHIVED' && slot.status !== 'ARCHIVED') return false

        if (q) {
          const sub = subjectMap.get(slot.subjectId)
          const fac = facultyMap.get(slot.facultyId)
          const cls = classMap.get(slot.classId)
          const hay = [
            sub?.code,
            sub?.name,
            fac?.fullName,
            cls?.displayName,
            cls?.sectionCode,
            slot.room,
          ]
            .filter(Boolean)
            .join(' ')
            .toLowerCase()
          if (!hay.includes(q)) return false
        }
        return true
      })
      .sort((a, b) => String(a.startTime || '').localeCompare(String(b.startTime || '')))
  }, [
    timetableSlots,
    sessionFilter,
    isSuperAdmin,
    departmentFilter,
    classFilter,
    dayFilter,
    statusFilter,
    search,
    subjectMap,
    facultyMap,
    classMap,
  ])

  const draftCountInScope = useMemo(
    () => filteredSlots.filter((s) => s.status === 'DRAFT').length,
    [filteredSlots]
  )

  const summaryCards = [
    { label: 'Visible Slots', value: filteredSlots.length, icon: CalendarClock },
    {
      label: 'Published Slots',
      value: filteredSlots.filter((s) => s.status === 'PUBLISHED').length,
      icon: CheckCircle2,
    },
    ...(isSuperAdmin ? [{ label: 'Draft Slots', value: draftCountInScope, icon: FileText }] : []),
    { label: 'Published Versions', value: timetableVersions.length, icon: Layers },
  ]

  const groupedByView = useMemo(() => {
    const groupsMap = new Map()
    filteredSlots.forEach((slot) => {
      let key = slot.dayOfWeek || 'MON'
      if (viewMode === 'CLASS') {
        const cls = classMap.get(slot.classId)
        key =
          cls?.displayName || cls?.sectionCode || slot.sectionCode || slot.section || 'Unassigned'
      } else if (viewMode === 'FACULTY') {
        const fac = facultyMap.get(slot.facultyId)
        key = fac?.fullName || slot.facultyName || slot.facultyId || 'Unassigned'
      } else if (viewMode === 'ROOM') {
        key = slot.room || 'Unassigned'
      }
      if (!groupsMap.has(key)) groupsMap.set(key, [])
      groupsMap.get(key).push(slot)
    })
    return Array.from(groupsMap.entries())
  }, [filteredSlots, viewMode, classMap, facultyMap])

  const handlePublishDrafts = async () => {
    setBusy(true)
    setFeedback({ type: '', text: '' })
    try {
      const version = await publishTimetable({
        sessionId: sessionFilter !== 'ALL' ? sessionFilter : undefined,
        departmentId: isSuperAdmin && departmentFilter !== 'ALL' ? departmentFilter : undefined,
        classId: classFilter !== 'ALL' ? classFilter : undefined,
      })
      setPublishConfirm(false)
      setFeedback({
        type: 'success',
        text: `Published timetable version v${version.versionNumber} (${version.slotCount} slot(s)).`,
      })
    } catch (err) {
      setFeedback({ type: 'error', text: err?.message || 'Unable to publish timetable.' })
    } finally {
      setBusy(false)
    }
  }

  const handleArchiveSlot = async () => {
    if (!archiveTarget) return
    setBusy(true)
    setFeedback({ type: '', text: '' })
    try {
      await setTimetableSlotStatus(archiveTarget.id, 'ARCHIVED')
      setArchiveTarget(null)
      setFeedback({ type: 'success', text: 'Timetable slot archived to history.' })
    } catch (err) {
      setFeedback({ type: 'error', text: err?.message || 'Unable to archive slot.' })
    } finally {
      setBusy(false)
    }
  }

  const renderSlotCard = (slot) => {
    const sub = subjectMap.get(slot.subjectId)
    const fac = facultyMap.get(slot.facultyId)
    const cls = classMap.get(slot.classId)
    const grp = slot.groupId ? groupMap.get(slot.groupId) : null
    const dept = deptMap.get(slot.departmentId)

    return (
      <div
        key={slot.id}
        className="rounded-xl border border-abes-border bg-abes-bg/70 p-3 text-xs transition-colors"
      >
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <span className="font-semibold text-abes-maroon">
            {slot.dayOfWeek} · {slot.startTime}–{slot.endTime}
          </span>
          <span
            className={`font-semibold ${
              slot.status === 'PUBLISHED'
                ? 'text-emerald-700 dark:text-emerald-400'
                : slot.status === 'DRAFT'
                  ? 'text-amber-700 dark:text-amber-400'
                  : 'text-abes-muted'
            }`}
          >
            {slot.status}
          </span>
        </div>
        <p className="mt-1 font-semibold text-abes-navy">
          {sub?.code} — {sub?.name}
        </p>
        <p className="mt-0.5 text-abes-muted">
          {dept?.code} • {cls?.displayName || cls?.sectionCode} •{' '}
          {grp ? `Group ${grp.name}` : 'All'} • {slot.slotType}
        </p>
        <p className="mt-0.5 text-abes-muted">
          {fac?.fullName} • Room: <span className="font-medium text-abes-navy">{slot.room}</span>
        </p>

        {isSuperAdmin && slot.status !== 'ARCHIVED' && (
          <div className="mt-2.5 flex flex-wrap items-center gap-2 border-t border-abes-border/70 pt-2">
            {slot.status === 'DRAFT' && (
              <button
                type="button"
                onClick={() => setSlotModal({ mode: 'edit', slot })}
                className="inline-flex items-center gap-1 rounded-md border border-abes-border bg-abes-surface px-2 py-1 text-[11px] font-medium text-abes-navy hover:border-abes-maroon"
              >
                <Edit3 className="h-3 w-3" />
                Edit Draft
              </button>
            )}
            <button
              type="button"
              onClick={() => setArchiveTarget(slot)}
              className="inline-flex items-center gap-1 rounded-md border border-abes-border bg-abes-surface px-2 py-1 text-[11px] font-medium text-abes-navy hover:border-abes-maroon"
            >
              <Archive className="h-3 w-3" />
              Archive
            </button>
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Central Timetable Management"
        description="Build weekly class schedules with interval overlap checks, draft/publish workflow, and immutable version history."
        icon={CalendarClock}
        previewRole={previewRole}
        departmentCode={departmentCode}
        viewOnly={!isSuperAdmin}
        actions={
          isSuperAdmin ? (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setSlotModal({ mode: 'create', slot: null })}
                className="inline-flex items-center gap-1.5 rounded-md bg-abes-maroon px-3.5 py-2 text-xs font-semibold text-white hover:bg-abes-maroon/90"
              >
                <Plus className="h-4 w-4" />
                Add Draft Slot
              </button>
              <button
                type="button"
                disabled={draftCountInScope === 0}
                onClick={() => setPublishConfirm(true)}
                className="inline-flex items-center gap-1.5 rounded-md border border-abes-border bg-abes-bg px-3.5 py-2 text-xs font-semibold text-abes-navy hover:border-abes-maroon disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" />
                Publish Drafts ({draftCountInScope})
              </button>
            </div>
          ) : null
        }
      />

      {!isSuperAdmin && (
        <div className="rounded-2xl border border-abes-border bg-abes-surface px-5 py-3 text-xs text-abes-muted shadow-xs">
          Department Admin has read-only access to published timetables for {departmentCode}. Draft
          slots and central timetable editing are restricted to Super Admin.
        </div>
      )}

      {(error || feedback.text) && (
        <div
          className={`rounded-2xl border px-5 py-3 text-xs font-medium ${
            error || feedback.type === 'error'
              ? 'border-red-300 bg-red-50 text-red-700 dark:border-red-800/60 dark:bg-red-950/40 dark:text-red-300'
              : 'border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-300'
          }`}
        >
          {error || feedback.text}
        </div>
      )}

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {summaryCards.map((card) => {
          const Icon = card.icon
          return (
            <article
              key={card.label}
              className="rounded-2xl border border-abes-border bg-abes-surface p-5 shadow-xs"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-abes-muted">{card.label}</span>
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-abes-bg text-abes-maroon">
                  <Icon className="h-4 w-4" />
                </div>
              </div>
              <p className="mt-3 text-2xl font-bold text-abes-navy">{card.value}</p>
            </article>
          )
        })}
      </section>

      <AdminFilterBar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search subject, faculty, class, or room..."
        filters={[
          {
            id: 'viewMode',
            ariaLabel: 'Timetable view mode',
            value: viewMode,
            onChange: setViewMode,
            options: [
              { value: 'WEEKLY', label: 'Weekly Grid (Mon–Sat)' },
              { value: 'DAILY', label: 'Daily Schedule' },
              { value: 'CLASS', label: 'By Class' },
              { value: 'FACULTY', label: 'By Faculty' },
              { value: 'ROOM', label: 'By Room' },
            ],
          },
          {
            id: 'session',
            ariaLabel: 'Filter by academic session',
            value: sessionFilter,
            onChange: setSessionFilter,
            options: [
              { value: 'ALL', label: 'All Sessions' },
              ...academicSessions.map((s) => ({ value: s.id, label: `${s.name} (${s.term})` })),
            ],
          },
          ...(isSuperAdmin
            ? [
                {
                  id: 'department',
                  ariaLabel: 'Filter by department',
                  value: departmentFilter,
                  onChange: setDepartmentFilter,
                  options: [
                    { value: 'ALL', label: 'All Departments' },
                    ...departments.map((d) => ({ value: d.id, label: `${d.code} — ${d.name}` })),
                  ],
                },
              ]
            : []),
          {
            id: 'class',
            ariaLabel: 'Filter by class',
            value: classFilter,
            onChange: setClassFilter,
            options: [
              { value: 'ALL', label: 'All Classes' },
              ...classes.map((c) => ({
                value: c.id,
                label: `${c.displayName || c.sectionCode} (Sem ${c.semester})`,
              })),
            ],
          },
          {
            id: 'day',
            ariaLabel: 'Filter by day',
            value: dayFilter,
            onChange: setDayFilter,
            options: [
              { value: 'ALL', label: 'All Days' },
              ...DAYS.map((d) => ({ value: d, label: DAY_LABELS[d] })),
            ],
          },
          ...(isSuperAdmin
            ? [
                {
                  id: 'status',
                  ariaLabel: 'Filter by slot status',
                  value: statusFilter,
                  onChange: setStatusFilter,
                  options: [
                    { value: 'ACTIVE_AND_DRAFT', label: 'Published & Draft' },
                    { value: 'PUBLISHED', label: 'Published Only' },
                    { value: 'DRAFT', label: 'Draft Only' },
                    { value: 'ARCHIVED', label: 'Archived' },
                  ],
                },
              ]
            : []),
        ]}
      />

      {loading ? (
        <div className="rounded-2xl border border-abes-border bg-abes-surface p-8 text-center text-sm text-abes-muted shadow-xs">
          Loading timetable...
        </div>
      ) : viewMode === 'WEEKLY' ? (
        <section className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {DAYS.filter((d) => dayFilter === 'ALL' || dayFilter === d).map((day) => {
            const daySlots = filteredSlots.filter((s) => s.dayOfWeek === day)
            return (
              <article
                key={day}
                className="rounded-2xl border border-abes-border bg-abes-surface p-4 shadow-xs"
              >
                <div className="mb-3 flex items-center justify-between border-b border-abes-border pb-2">
                  <h3 className="text-sm font-semibold text-abes-navy">{DAY_LABELS[day]}</h3>
                  <span className="text-xs text-abes-muted">{daySlots.length} slot(s)</span>
                </div>
                {daySlots.length === 0 ? (
                  <p className="py-6 text-center text-xs text-abes-muted">No classes scheduled.</p>
                ) : (
                  <div className="space-y-2.5">{daySlots.map(renderSlotCard)}</div>
                )}
              </article>
            )
          })}
        </section>
      ) : groupedByView.length === 0 ? (
        <div className="rounded-2xl border border-abes-border bg-abes-surface p-8 text-center text-xs text-abes-muted shadow-xs">
          No timetable slots match the selected filters.
        </div>
      ) : (
        <section className="space-y-4">
          {groupedByView.map(([groupTitle, list], idx) => (
            <article
              key={groupTitle || `group-${idx}`}
              className="rounded-2xl border border-abes-border bg-abes-surface p-5 shadow-xs"
            >
              <div className="mb-3 flex items-center justify-between border-b border-abes-border pb-2">
                <h3 className="text-sm font-semibold text-abes-navy">
                  {DAY_LABELS[groupTitle] || groupTitle}
                </h3>
                <span className="text-xs text-abes-muted">{list.length} slot(s)</span>
              </div>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
                {list.map(renderSlotCard)}
              </div>
            </article>
          ))}
        </section>
      )}

      <section className="rounded-2xl border border-abes-border bg-abes-surface p-6 shadow-xs">
        <h3 className="text-base font-semibold text-abes-navy">Published Timetable Versions</h3>
        <p className="mt-0.5 text-xs text-abes-muted">
          Immutable publication history preserved across schedule updates.
        </p>
        {timetableVersions.length === 0 ? (
          <p className="mt-4 text-xs text-abes-muted">No published versions recorded yet.</p>
        ) : (
          <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
            {timetableVersions.map((ver) => {
              const cls = classMap.get(ver.classId)
              const sess = sessionMap.get(ver.sessionId)
              const dept = deptMap.get(ver.departmentId)
              return (
                <div
                  key={ver.id}
                  className="rounded-xl border border-abes-border bg-abes-bg/60 p-3.5 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-abes-navy">
                      v{ver.versionNumber} • {dept?.code} {cls?.displayName || cls?.sectionCode}
                    </span>
                    <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                      {ver.status}
                    </span>
                  </div>
                  <p className="mt-1 text-abes-muted">
                    {sess?.name} ({sess?.term}) • {ver.slotCount} slot(s) published by{' '}
                    {ver.publishedBy}
                  </p>
                  <p className="mt-0.5 text-[11px] text-abes-muted">
                    {new Date(ver.publishedAt).toLocaleString()} — {ver.notes}
                  </p>
                </div>
              )
            })}
          </div>
        )}
      </section>

      {slotModal && isSuperAdmin && (
        <TimetableSlotModal
          mode={slotModal.mode}
          initialSlot={slotModal.slot}
          academicSessions={academicSessions}
          departments={departments}
          branches={branches}
          classes={classes}
          groups={groups}
          subjects={subjects}
          faculty={faculty}
          facultyAllocations={facultyAllocations}
          onClose={() => setSlotModal(null)}
          onSubmit={async (payload) => {
            if (slotModal.mode === 'edit' && slotModal.slot) {
              await updateTimetableSlot(slotModal.slot.id, payload)
              setFeedback({ type: 'success', text: 'Draft timetable slot updated.' })
            } else {
              await createTimetableSlot(payload)
              setFeedback({ type: 'success', text: 'Draft timetable slot created.' })
            }
          }}
        />
      )}

      {publishConfirm && (
        <ConfirmActionModal
          title="Publish Draft Timetable Slots"
          message="Publishing converts all matching DRAFT slots into an immutable PUBLISHED version visible to Department Admins."
          detail={`${draftCountInScope} draft slot(s) in current filter scope will be published.`}
          confirmLabel="Publish Timetable"
          busy={busy}
          onCancel={() => setPublishConfirm(false)}
          onConfirm={handlePublishDrafts}
        />
      )}

      {archiveTarget && (
        <ConfirmActionModal
          title="Archive Timetable Slot"
          message="Archiving removes this slot from active schedules while preserving historical records."
          detail={`${archiveTarget.dayOfWeek} ${archiveTarget.startTime}–${archiveTarget.endTime} (${archiveTarget.room})`}
          confirmLabel="Archive Slot"
          busy={busy}
          onCancel={() => setArchiveTarget(null)}
          onConfirm={handleArchiveSlot}
        />
      )}
    </div>
  )
}
