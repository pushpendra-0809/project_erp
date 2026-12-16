import { useState } from 'react'
import { CheckCircle2, ClipboardCheck, FileSpreadsheet, Lock, Save } from 'lucide-react'
import { useFacultyData } from '../../../hooks/useFacultyData'
import { exportAttendanceWorkbook } from '../../../lib/excelExport'
import DemoDataBadge from '../components/DemoDataBadge'

const STATUS_OPTIONS = [
  {
    value: 'P',
    label: 'P',
    title: 'Present',
    activeClass:
      'font-extrabold text-emerald-600 underline decoration-2 underline-offset-4 dark:text-emerald-400',
    idleClass:
      'font-semibold text-abes-muted/45 hover:text-emerald-600 dark:hover:text-emerald-400',
  },
  {
    value: 'A',
    label: 'A',
    title: 'Absent',
    activeClass:
      'font-extrabold text-abes-maroon underline decoration-2 underline-offset-4 dark:text-rose-400',
    idleClass: 'font-semibold text-abes-muted/45 hover:text-abes-maroon dark:hover:text-rose-400',
  },
  {
    value: 'E',
    label: 'E',
    title: 'Exemption (Neutral)',
    activeClass:
      'font-extrabold text-amber-600 underline decoration-2 underline-offset-4 dark:text-amber-400',
    idleClass: 'font-semibold text-abes-muted/45 hover:text-amber-600 dark:hover:text-amber-400',
  },
]

const TIME_SLOTS = [
  'P1 • 08.50-09.40',
  'P2 • 09.40-10.30',
  'P3 • 10.40-11.30',
  'P4 • 11.30-12.20',
  'P5 • 12.20-1.10',
  'P6 • 2.00-2.50',
  'P7 • 2.50-3.40',
  'P8 • 3.40-4.30',
]

function getTodayIsoDate() {
  return new Date().toISOString().slice(0, 10)
}

export default function FacultyAttendancePage() {
  const { data, loading, error, refresh, saveSessionAttendance } = useFacultyData()
  const [selectedKey, setSelectedKey] = useState('')
  const [selectedTimeSlot, setSelectedTimeSlot] = useState('')
  const [marksBySession, setMarksBySession] = useState({})
  const [statusMessage, setStatusMessage] = useState('')
  const [errorMessage, setErrorMessage] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const [isExporting, setIsExporting] = useState(false)

  if (loading) {
    return (
      <div className="rounded-2xl border border-abes-border bg-abes-surface p-8 text-sm text-abes-muted shadow-xs">
        Loading attendance register...
      </div>
    )
  }

  if (error || !data) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-abes-border bg-abes-surface p-8 text-sm text-abes-maroon shadow-xs">
        <span>{error || 'Unable to load attendance register.'}</span>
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

  const { assignments = [], rosters = {}, lockedAttendanceSessions = {}, isDemoData } = data
  const activeKey = selectedKey
  const activeAssignment = assignments.find((a) => `${a.section}::${a.subjectCode}` === activeKey)
  const students = activeAssignment ? (rosters[activeKey] ?? []) : []

  const sessionDate = getTodayIsoDate()
  const sessionKey = `${activeKey}::${sessionDate}::${selectedTimeSlot || 'default'}`
  const lockedSession =
    activeAssignment && selectedTimeSlot ? (lockedAttendanceSessions[sessionKey] ?? null) : null
  const isLocked = Boolean(lockedSession)

  const classMarks = marksBySession[sessionKey] ?? {}

  const getStudentStatus = (rollNumber) => {
    if (isLocked && lockedSession.records?.[rollNumber]) {
      return lockedSession.records[rollNumber]
    }
    return classMarks[rollNumber] ?? 'A'
  }

  const setStudentStatus = (rollNumber, status) => {
    if (isLocked || isSaving) return
    setMarksBySession((prev) => ({
      ...prev,
      [sessionKey]: {
        ...(prev[sessionKey] ?? {}),
        [rollNumber]: status,
      },
    }))
    setErrorMessage('')
    setStatusMessage('')
  }

  const markAllAs = (status) => {
    if (isLocked || isSaving) return
    const nextClassMarks = Object.fromEntries(students.map((s) => [s.rollNumber, status]))
    setMarksBySession((prev) => ({
      ...prev,
      [sessionKey]: nextClassMarks,
    }))
    setErrorMessage('')
    setStatusMessage('')
  }

  const summary = students.reduce(
    (acc, student) => {
      const status = getStudentStatus(student.rollNumber)
      if (status === 'P') acc.present += 1
      else if (status === 'E') acc.exempt += 1
      else acc.absent += 1
      return acc
    },
    { present: 0, absent: 0, exempt: 0 }
  )

  const handleSaveSession = async () => {
    if (!activeAssignment || !selectedTimeSlot || isLocked || isSaving) return
    setIsSaving(true)
    setErrorMessage('')
    setStatusMessage('')
    try {
      const records = students.map((student) => ({
        rollNumber: student.rollNumber,
        status: getStudentStatus(student.rollNumber),
      }))
      await saveSessionAttendance({
        section: activeAssignment.section,
        subjectCode: activeAssignment.subjectCode,
        date: sessionDate,
        timeSlot: selectedTimeSlot,
        records,
      })
      setStatusMessage(
        `Attendance saved and locked for ${activeAssignment.section} • ${activeAssignment.subjectCode} (${selectedTimeSlot}, ${sessionDate}).`
      )
    } catch (err) {
      setErrorMessage(err?.message || 'Unable to save attendance.')
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <div className="space-y-5">
      <section className="rounded-2xl border border-abes-border bg-abes-surface p-5 shadow-xs">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-abes-bg text-abes-maroon">
              <ClipboardCheck className="h-6 w-6" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xl font-semibold text-abes-navy">Attendance Management</h2>
                <DemoDataBadge visible={isDemoData} />
              </div>
              <p className="text-xs text-abes-muted">
                {activeAssignment && selectedTimeSlot
                  ? [activeAssignment.section, activeAssignment.type, selectedTimeSlot, sessionDate]
                      .filter(Boolean)
                      .join(' • ')
                  : 'Select a class and time slot to mark attendance'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              aria-label="Select assigned class or lab"
              value={activeKey}
              onChange={(e) => {
                setSelectedKey(e.target.value)
                setStatusMessage('')
                setErrorMessage('')
              }}
              className="rounded-xl border border-abes-border bg-abes-bg px-3.5 py-2 text-xs font-semibold text-abes-navy focus:border-abes-maroon focus:outline-none"
            >
              <option value="">Select Class</option>
              {assignments.map((a) => {
                const key = `${a.section}::${a.subjectCode}`
                return (
                  <option key={a.id} value={key}>
                    {a.section} • {a.subjectCode} — {a.subjectName}
                    {a.type ? ` (${a.type})` : ''}
                  </option>
                )
              })}
            </select>

            <select
              aria-label="Select time slot"
              value={selectedTimeSlot}
              onChange={(e) => {
                setSelectedTimeSlot(e.target.value)
                setStatusMessage('')
                setErrorMessage('')
              }}
              className="rounded-xl border border-abes-border bg-abes-bg px-3.5 py-2 text-xs font-semibold text-abes-navy focus:border-abes-maroon focus:outline-none"
            >
              <option value="">Select Time Slot</option>
              {TIME_SLOTS.map((slot) => (
                <option key={slot} value={slot}>
                  {slot}
                </option>
              ))}
            </select>

            <button
              type="button"
              disabled={isExporting || assignments.length === 0}
              onClick={async () => {
                setIsExporting(true)
                setErrorMessage('')
                try {
                  await exportAttendanceWorkbook({
                    assignments,
                    rosters,
                    lockedAttendanceSessions,
                    activeClassKey: activeKey,
                    activeTimeSlot: selectedTimeSlot,
                    activeDate: activeKey && selectedTimeSlot ? sessionDate : '',
                  })
                  setStatusMessage('Exported attendance report as .xlsx workbook.')
                } catch (err) {
                  setErrorMessage(err?.message || 'Unable to export attendance.')
                } finally {
                  setIsExporting(false)
                }
              }}
              className="inline-flex items-center gap-1.5 rounded-md border border-abes-border bg-abes-bg px-3.5 py-2 text-xs font-semibold text-abes-navy transition-colors hover:bg-abes-border/50 disabled:opacity-50"
            >
              <FileSpreadsheet className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
              <span>{isExporting ? 'Exporting...' : 'Export .xlsx'}</span>
            </button>
          </div>
        </div>

        {statusMessage && (
          <div className="mt-4 flex items-center gap-2 rounded-xl border border-abes-gold/50 bg-abes-bg px-4 py-2.5 text-xs font-medium text-abes-navy">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-abes-maroon" />
            <span>{statusMessage}</span>
          </div>
        )}

        {errorMessage && (
          <div
            role="alert"
            className="mt-4 rounded-xl border border-red-300 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-700"
          >
            {errorMessage}
          </div>
        )}
      </section>

      {!activeAssignment || !selectedTimeSlot ? (
        <section className="rounded-2xl border border-abes-border bg-abes-surface p-10 text-center text-sm text-abes-muted shadow-xs">
          {!activeAssignment
            ? 'Please select a class or lab and time slot from the dropdowns above to mark attendance.'
            : 'Please select a time slot from the dropdown above to mark attendance.'}
        </section>
      ) : (
        <section className="overflow-hidden rounded-2xl border border-abes-border bg-abes-surface shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-abes-border bg-abes-bg/50 px-6 py-3">
            <div className="flex flex-wrap items-center gap-2 text-xs text-abes-muted">
              <span className="font-semibold text-abes-navy">Legend:</span>
              <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                P = Present
              </span>
              <span>•</span>
              <span className="font-semibold text-abes-maroon dark:text-rose-300">
                A = Absent (Default)
              </span>
              <span>•</span>
              <span className="font-semibold text-amber-700 dark:text-amber-400">
                E = Exemption (Neutral)
              </span>
            </div>

            {!isLocked && (
              <div className="flex items-center gap-4">
                <button
                  type="button"
                  onClick={() => markAllAs('P')}
                  className="bg-transparent px-1 py-0.5 text-xs font-semibold text-emerald-700 transition-colors hover:underline dark:text-emerald-400"
                >
                  Mark All P
                </button>
                <button
                  type="button"
                  onClick={() => markAllAs('A')}
                  className="bg-transparent px-1 py-0.5 text-xs font-semibold text-abes-muted transition-colors hover:text-abes-maroon hover:underline"
                >
                  Reset All A
                </button>
              </div>
            )}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-sm">
              <thead className="bg-abes-bg text-xs font-semibold text-abes-navy uppercase">
                <tr>
                  <th className="px-6 py-3">Roll No</th>
                  <th className="px-4 py-3">Student Name</th>
                  <th className="px-4 py-3 text-center">Status (P / A / E)</th>
                  <th className="px-4 py-3 text-right">Present / Total</th>
                  <th className="px-6 py-3 text-right">%</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-abes-border">
                {students.map((student) => {
                  const status = getStudentStatus(student.rollNumber)
                  const { present, total } = student.attendance
                  const pct = total > 0 ? ((present / total) * 100).toFixed(1) : '0.0'

                  return (
                    <tr key={student.rollNumber} className="hover:bg-abes-bg/40">
                      <td className="px-6 py-3 font-medium text-abes-maroon">
                        {student.rollNumber}
                      </td>
                      <td className="px-4 py-3 font-medium text-abes-text">{student.fullName}</td>
                      <td className="px-4 py-3">
                        <div
                          role="group"
                          aria-label={`Attendance status for ${student.fullName}`}
                          className="flex items-center justify-center gap-3"
                        >
                          {STATUS_OPTIONS.map((option) => {
                            const isSelected = status === option.value
                            return (
                              <button
                                key={option.value}
                                type="button"
                                title={option.title}
                                aria-pressed={isSelected}
                                disabled={isLocked || isSaving}
                                onClick={() => setStudentStatus(student.rollNumber, option.value)}
                                className={`bg-transparent px-1.5 py-1 text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
                                  isSelected ? option.activeClass : option.idleClass
                                }`}
                              >
                                {option.label}
                              </button>
                            )
                          })}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right font-medium text-abes-muted">
                        {present} / {total}
                      </td>
                      <td className="px-6 py-3 text-right font-semibold text-abes-navy">{pct}%</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          <div className="flex flex-col gap-3 border-t border-abes-border bg-abes-bg/50 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-4 text-xs font-medium">
              <span className="text-emerald-700 dark:text-emerald-400">
                Present: <strong>{summary.present}</strong>
              </span>
              <span className="text-abes-maroon dark:text-rose-300">
                Absent: <strong>{summary.absent}</strong>
              </span>
              <span className="text-amber-700 dark:text-amber-400">
                Exemption: <strong>{summary.exempt}</strong>
              </span>
            </div>

            {isLocked ? (
              <div className="inline-flex items-center gap-2 rounded-md border border-abes-border bg-abes-surface px-4 py-2 text-xs font-semibold text-abes-muted">
                <Lock className="h-3.5 w-3.5 text-abes-maroon" />
                <span>Attendance Saved &amp; Locked</span>
              </div>
            ) : (
              <button
                type="button"
                disabled={isSaving || students.length === 0}
                onClick={handleSaveSession}
                className="inline-flex items-center justify-center gap-2 rounded-md bg-abes-maroon px-5 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Save className="h-3.5 w-3.5" />
                <span>{isSaving ? 'Saving...' : 'Save Attendance'}</span>
              </button>
            )}
          </div>
        </section>
      )}
    </div>
  )
}
