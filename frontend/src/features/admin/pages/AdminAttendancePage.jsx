import { useMemo, useState } from 'react'
import {
  CheckCircle2,
  ClipboardCheck,
  Download,
  Edit3,
  History,
  MinusCircle,
  Percent,
  XCircle,
} from 'lucide-react'
import { useAdminData } from '../../../hooks/useAdminData'
import { exportAdminAttendanceWorkbook } from '../../../lib/excelExport'
import AdminDataTable from '../components/AdminDataTable'
import AdminFilterBar from '../components/AdminFilterBar'
import AdminPageHeader from '../components/AdminPageHeader'
import AttendanceCorrectionModal from '../components/AttendanceCorrectionModal'

function statusTextClass(status) {
  if (status === 'PRESENT') return 'text-emerald-700 dark:text-emerald-400'
  if (status === 'ABSENT') return 'text-red-700 dark:text-red-400'
  return 'text-amber-700 dark:text-amber-400'
}

export default function AdminAttendancePage() {
  const {
    data,
    departments,
    academicSessions,
    classes,
    groups,
    subjects,
    faculty,
    students,
    adminAttendanceRecords,
    attendanceSummary,
    attendanceCorrections,
    previewRole,
    loading,
    error,
    correctAdminAttendance,
  } = useAdminData()

  const isSuperAdmin = previewRole === 'SUPER_ADMIN'
  const departmentCode = data?.identity?.departmentCode || (isSuperAdmin ? 'ALL' : 'CSE')

  const [activeTab, setActiveTab] = useState('REGISTER')
  const [search, setSearch] = useState('')
  const [sessionFilter, setSessionFilter] = useState('ALL')
  const [departmentFilter, setDepartmentFilter] = useState('ALL')
  const [classFilter, setClassFilter] = useState('ALL')
  const [subjectFilter, setSubjectFilter] = useState('ALL')
  const [facultyFilter, setFacultyFilter] = useState('ALL')
  const [statusFilter, setStatusFilter] = useState('ALL')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')

  const [correctingRecord, setCorrectingRecord] = useState(null)
  const [exporting, setExporting] = useState(false)
  const [feedback, setFeedback] = useState({ type: '', text: '' })

  const deptMap = useMemo(() => new Map(departments.map((d) => [d.id, d])), [departments])
  const classMap = useMemo(() => new Map(classes.map((c) => [c.id, c])), [classes])
  const groupMap = useMemo(() => new Map(groups.map((g) => [g.id, g])), [groups])
  const subjectMap = useMemo(() => new Map(subjects.map((s) => [s.id, s])), [subjects])
  const facultyMap = useMemo(() => new Map(faculty.map((f) => [f.id, f])), [faculty])
  const studentMap = useMemo(() => new Map(students.map((s) => [s.id, s])), [students])

  const filteredRecords = useMemo(() => {
    const q = search.trim().toLowerCase()
    return adminAttendanceRecords.filter((rec) => {
      if (sessionFilter !== 'ALL' && rec.sessionId !== sessionFilter) return false
      if (isSuperAdmin && departmentFilter !== 'ALL' && rec.departmentId !== departmentFilter) {
        return false
      }
      if (classFilter !== 'ALL' && rec.classId !== classFilter) return false
      if (subjectFilter !== 'ALL' && rec.subjectId !== subjectFilter) return false
      if (facultyFilter !== 'ALL' && rec.facultyId !== facultyFilter) return false
      if (statusFilter !== 'ALL' && rec.status !== statusFilter) return false
      if (dateFrom && rec.attendanceDate < dateFrom) return false
      if (dateTo && rec.attendanceDate > dateTo) return false

      if (q) {
        const stu = studentMap.get(rec.studentId)
        const sub = subjectMap.get(rec.subjectId)
        const cls = classMap.get(rec.classId)
        const hay = [
          stu?.fullName || rec.studentName,
          stu?.rollNumber || rec.rollNumber,
          sub?.code,
          sub?.name || rec.subjectLabel,
          cls?.displayName,
          cls?.sectionCode || rec.classLabel,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [
    adminAttendanceRecords,
    sessionFilter,
    isSuperAdmin,
    departmentFilter,
    classFilter,
    subjectFilter,
    facultyFilter,
    statusFilter,
    dateFrom,
    dateTo,
    search,
    studentMap,
    subjectMap,
    classMap,
  ])

  const filteredCorrections = useMemo(() => {
    const q = search.trim().toLowerCase()
    return attendanceCorrections.filter((corr) => {
      if (isSuperAdmin && departmentFilter !== 'ALL' && corr.departmentId !== departmentFilter) {
        return false
      }
      if (classFilter !== 'ALL' && corr.classId !== classFilter) return false
      if (subjectFilter !== 'ALL' && corr.subjectId !== subjectFilter) return false
      if (q) {
        const stu = studentMap.get(corr.studentId)
        const sub = subjectMap.get(corr.subjectId)
        const hay = [stu?.fullName, stu?.rollNumber, sub?.code, corr.reason, corr.correctedBy]
          .filter(Boolean)
          .join(' ')
          .toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [
    attendanceCorrections,
    isSuperAdmin,
    departmentFilter,
    classFilter,
    subjectFilter,
    search,
    studentMap,
    subjectMap,
  ])

  const stats = useMemo(() => {
    if (attendanceSummary) {
      return {
        total: attendanceSummary.totalRecords ?? filteredRecords.length,
        present: attendanceSummary.totalPresent ?? 0,
        absent: attendanceSummary.totalAbsent ?? 0,
        exempt: filteredRecords.reduce((sum, r) => sum + (r.exempt ?? 0), 0),
        pct: `${attendanceSummary.averagePercentage ?? 0}%`,
      }
    }
    const present = filteredRecords.filter((r) => r.status === 'PRESENT').length
    const absent = filteredRecords.filter((r) => r.status === 'ABSENT').length
    const exempt = filteredRecords.filter((r) => r.status === 'EXEMPT').length
    const eligible = present + absent
    const pct = eligible > 0 ? `${((present / eligible) * 100).toFixed(1)}%` : 'N/A'
    return { total: filteredRecords.length, present, absent, exempt, pct }
  }, [filteredRecords, attendanceSummary])

  const handleExport = async () => {
    setExporting(true)
    setFeedback({ type: '', text: '' })
    try {
      const exportRecords = filteredRecords.map((r) => {
        const stu = studentMap.get(r.studentId)
        const dept = deptMap.get(r.departmentId)
        const cls = classMap.get(r.classId)
        const grp = r.groupId ? groupMap.get(r.groupId) : null
        const sub = subjectMap.get(r.subjectId)
        const fac = facultyMap.get(r.facultyId)
        return {
          attendanceDate: r.attendanceDate,
          rollNumber: stu?.rollNumber || r.studentId,
          studentName: stu?.fullName || 'Unknown',
          departmentCode: dept?.code || '',
          classLabel: cls?.displayName || cls?.sectionCode || r.classId,
          groupLabel: grp?.name || 'All',
          subjectLabel: sub ? `${sub.code} — ${sub.name}` : r.subjectId,
          facultyName: fac?.fullName || r.facultyId,
          status: r.status,
          markedAt: r.markedAt,
        }
      })

      const exportCorrections = filteredCorrections.map((c) => {
        const stu = studentMap.get(c.studentId)
        const cls = classMap.get(c.classId)
        const sub = subjectMap.get(c.subjectId)
        return {
          correctedAt: c.correctedAt,
          attendanceDate: c.attendanceDate,
          rollNumber: stu?.rollNumber || c.studentId,
          studentName: stu?.fullName || 'Unknown',
          classLabel: cls?.displayName || cls?.sectionCode || c.classId,
          subjectLabel: sub ? `${sub.code} — ${sub.name}` : c.subjectId,
          previousStatus: c.previousStatus,
          correctedStatus: c.correctedStatus,
          reason: c.reason,
          correctedBy: c.correctedBy,
        }
      })

      await exportAdminAttendanceWorkbook({
        records: exportRecords,
        corrections: exportCorrections,
        filterLabel: departmentCode,
      })
      setFeedback({ type: 'success', text: 'Exported Admin Attendance & Corrections workbook.' })
    } catch (err) {
      setFeedback({ type: 'error', text: err?.message || 'Unable to export attendance.' })
    } finally {
      setExporting(false)
    }
  }

  const recordColumns = [
    {
      key: 'student',
      header: 'Student',
      render: (row) => {
        const stu = studentMap.get(row.studentId)
        return (
          <div>
            <p className="font-semibold text-abes-navy">
              {stu?.fullName || row.studentName || row.studentId}
            </p>
            <p className="text-xs text-abes-muted">{stu?.rollNumber || row.rollNumber || ''}</p>
          </div>
        )
      },
    },
    {
      key: 'classSubject',
      header: 'Class & Subject',
      render: (row) => {
        const cls = classMap.get(row.classId)
        const sub = subjectMap.get(row.subjectId)
        const dept = deptMap.get(row.departmentId)
        const subjectText = sub ? `${sub.code} — ${sub.name}` : row.subjectLabel || '—'
        const deptText = dept?.code || row.departmentCode || ''
        const classText = cls?.displayName || cls?.sectionCode || row.classLabel || ''
        return (
          <div>
            <p className="font-medium text-abes-navy">{subjectText}</p>
            <p className="text-xs text-abes-muted">
              {[deptText, classText].filter(Boolean).join(' • ') || '—'}
            </p>
          </div>
        )
      },
    },
    {
      key: 'date',
      header: 'Date',
      render: (row) => (
        <div>
          <p className="text-xs font-medium text-abes-navy">{row.attendanceDate}</p>
          <p className="text-[11px] text-abes-muted">
            {facultyMap.get(row.facultyId)?.fullName || ''}
          </p>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) =>
        row.status ? (
          <span className={`text-xs font-semibold ${statusTextClass(row.status)}`}>
            {row.status}
          </span>
        ) : (
          <span className="text-xs font-semibold text-abes-navy">
            {row.present ?? 0}/{row.total ?? 0} ({row.percentage ?? 0}%)
          </span>
        ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (row) => (
        <button
          type="button"
          onClick={() => setCorrectingRecord(row)}
          className="inline-flex items-center gap-1 rounded-md border border-abes-border bg-abes-bg px-2.5 py-1 text-xs font-medium text-abes-navy hover:border-abes-maroon"
        >
          <Edit3 className="h-3.5 w-3.5" />
          Correct
        </button>
      ),
    },
  ]

  const correctionColumns = [
    {
      key: 'student',
      header: 'Student',
      render: (row) => {
        const stu = studentMap.get(row.studentId)
        return (
          <div>
            <p className="font-semibold text-abes-navy">{stu?.fullName || row.studentId}</p>
            <p className="text-xs text-abes-muted">{stu?.rollNumber || ''}</p>
          </div>
        )
      },
    },
    {
      key: 'subject',
      header: 'Class & Subject',
      render: (row) => {
        const cls = classMap.get(row.classId)
        const sub = subjectMap.get(row.subjectId)
        return (
          <div>
            <p className="font-medium text-abes-navy">{sub?.code || row.subjectId}</p>
            <p className="text-xs text-abes-muted">
              {cls?.displayName || cls?.sectionCode} • {row.attendanceDate}
            </p>
          </div>
        )
      },
    },
    {
      key: 'change',
      header: 'Change',
      render: (row) =>
        row.previousPresent !== undefined ? (
          <div className="text-xs font-semibold text-abes-navy">
            <span>
              P:{row.previousPresent} A:{row.previousAbsent} E:{row.previousExempt ?? 0} (
              {row.previousTotal})
            </span>
            <span className="mx-1.5 text-abes-muted">→</span>
            <span className="text-abes-maroon">
              P:{row.nextPresent} A:{row.nextAbsent} E:{row.nextExempt ?? 0} ({row.nextTotal})
            </span>
          </div>
        ) : (
          <div className="text-xs font-semibold">
            <span className={statusTextClass(row.previousStatus)}>{row.previousStatus}</span>
            <span className="mx-1.5 text-abes-muted">→</span>
            <span className={statusTextClass(row.correctedStatus)}>{row.correctedStatus}</span>
          </div>
        ),
    },
    {
      key: 'reason',
      header: 'Reason',
      render: (row) => <p className="max-w-xs text-xs text-abes-text">{row.reason}</p>,
    },
    {
      key: 'actor',
      header: 'Corrected By',
      render: (row) => (
        <div>
          <p className="text-xs font-medium text-abes-navy">
            {row.correctedBy || row.correctedByUserId || 'Admin'}
          </p>
          <p className="text-[11px] text-abes-muted">
            {new Date(row.correctedAt || row.createdAt).toLocaleString()}
          </p>
        </div>
      ),
    },
  ]

  const summaryCards = [
    { label: 'Total Records', value: stats.total, icon: ClipboardCheck },
    { label: 'Present', value: stats.present, icon: CheckCircle2 },
    { label: 'Absent', value: stats.absent, icon: XCircle },
    { label: 'Exempt (Excluded)', value: stats.exempt, icon: MinusCircle },
    { label: 'Attendance %', value: stats.pct, icon: Percent },
  ]

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Attendance Management & Corrections"
        description="Inspect synthetic P/A/E attendance records, apply mandatory-reason corrections, and export audited reports."
        icon={ClipboardCheck}
        previewRole={previewRole}
        departmentCode={departmentCode}
        actions={
          <button
            type="button"
            disabled={exporting}
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 rounded-md border border-abes-border bg-abes-bg px-3.5 py-2 text-xs font-semibold text-abes-navy hover:border-abes-maroon disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" />
            {exporting ? 'Exporting...' : 'Export .xlsx'}
          </button>
        }
      />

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

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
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

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setActiveTab('REGISTER')}
          className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-2 text-xs font-semibold transition-colors ${
            activeTab === 'REGISTER'
              ? 'bg-abes-maroon text-white'
              : 'border border-abes-border bg-abes-surface text-abes-navy'
          }`}
        >
          <ClipboardCheck className="h-3.5 w-3.5" />
          Attendance Register ({filteredRecords.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('CORRECTIONS')}
          className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-2 text-xs font-semibold transition-colors ${
            activeTab === 'CORRECTIONS'
              ? 'bg-abes-maroon text-white'
              : 'border border-abes-border bg-abes-surface text-abes-navy'
          }`}
        >
          <History className="h-3.5 w-3.5" />
          Correction History ({filteredCorrections.length})
        </button>
      </div>

      <AdminFilterBar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search student, roll no, subject, or reason..."
        filters={[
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
            id: 'subject',
            ariaLabel: 'Filter by subject',
            value: subjectFilter,
            onChange: setSubjectFilter,
            options: [
              { value: 'ALL', label: 'All Subjects' },
              ...subjects.map((s) => ({ value: s.id, label: `${s.code} — ${s.name}` })),
            ],
          },
          {
            id: 'faculty',
            ariaLabel: 'Filter by faculty',
            value: facultyFilter,
            onChange: setFacultyFilter,
            options: [
              { value: 'ALL', label: 'All Faculty' },
              ...faculty.map((f) => ({ value: f.id, label: f.fullName })),
            ],
          },
          {
            id: 'status',
            ariaLabel: 'Filter by status',
            value: statusFilter,
            onChange: setStatusFilter,
            options: [
              { value: 'ALL', label: 'All Statuses' },
              { value: 'PRESENT', label: 'PRESENT' },
              { value: 'ABSENT', label: 'ABSENT' },
              { value: 'EXEMPT', label: 'EXEMPT' },
            ],
          },
        ]}
      >
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="date"
            aria-label="Date from"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="rounded-md border border-abes-border bg-abes-bg px-2.5 py-1.5 text-xs text-abes-navy focus:border-abes-maroon focus:outline-none"
          />
          <input
            type="date"
            aria-label="Date to"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className="rounded-md border border-abes-border bg-abes-bg px-2.5 py-1.5 text-xs text-abes-navy focus:border-abes-maroon focus:outline-none"
          />
        </div>
      </AdminFilterBar>

      {activeTab === 'REGISTER' ? (
        <AdminDataTable
          columns={recordColumns}
          rows={filteredRecords}
          loading={loading}
          emptyMessage="No attendance records match the active filters."
        />
      ) : (
        <AdminDataTable
          columns={correctionColumns}
          rows={filteredCorrections}
          loading={loading}
          emptyMessage="No attendance corrections have been recorded yet."
        />
      )}

      {correctingRecord && (
        <AttendanceCorrectionModal
          record={correctingRecord}
          studentLabel={`${studentMap.get(correctingRecord.studentId)?.fullName || correctingRecord.studentName || correctingRecord.studentId} (${studentMap.get(correctingRecord.studentId)?.rollNumber || correctingRecord.rollNumber || ''})`}
          classLabel={
            classMap.get(correctingRecord.classId)?.displayName ||
            classMap.get(correctingRecord.classId)?.sectionCode ||
            correctingRecord.classLabel ||
            correctingRecord.classId
          }
          subjectLabel={
            subjectMap.get(correctingRecord.subjectId)
              ? `${subjectMap.get(correctingRecord.subjectId).code} — ${subjectMap.get(correctingRecord.subjectId).name}`
              : correctingRecord.subjectLabel || ''
          }
          onClose={() => setCorrectingRecord(null)}
          onConfirm={async (payload) => {
            await correctAdminAttendance(correctingRecord.id, payload)
            setFeedback({
              type: 'success',
              text: payload.correctedStatus
                ? `Attendance updated to ${payload.correctedStatus} and logged in correction history.`
                : `Attendance updated (P:${payload.present} A:${payload.absent} E:${payload.exempt}) and logged in correction history.`,
            })
          }}
        />
      )}
    </div>
  )
}
