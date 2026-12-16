import { useCallback, useMemo, useState } from 'react'
import {
  BookOpen,
  Briefcase,
  Building2,
  ClipboardCheck,
  Download,
  FileBarChart2,
  Layers,
  UserCheck,
  Users,
} from 'lucide-react'
import { useAdminData } from '../../../hooks/useAdminData'
import {
  exportAdminAttendanceWorkbook,
  exportAdminReportWorkbook,
  exportAdminStudentsWorkbook,
} from '../../../lib/excelExport'
import AdminDataTable from '../components/AdminDataTable'
import AdminFilterBar from '../components/AdminFilterBar'
import AdminPageHeader from '../components/AdminPageHeader'
import StatusTextBadge from '../components/StatusTextBadge'

const REPORT_TABS = [
  { id: 'STUDENTS', label: 'Student Reports' },
  { id: 'FACULTY', label: 'Faculty Reports' },
  { id: 'ACADEMIC', label: 'Academic & Subjects' },
  { id: 'ATTENDANCE', label: 'Attendance Reports' },
  { id: 'ALLOCATIONS', label: 'Allocation Reports' },
]

export default function AdminReportsPage() {
  const {
    data,
    departments,
    branches,
    academicSessions,
    classes,
    groups,
    subjects,
    faculty,
    students,
    facultyAllocations,
    adminAttendanceRecords,
    attendanceCorrections,
    previewRole,
    loading,
    error,
  } = useAdminData()

  const isSuperAdmin = previewRole === 'SUPER_ADMIN'
  const departmentCode = data?.identity?.departmentCode || (isSuperAdmin ? 'ALL' : 'CSE')

  const [activeTab, setActiveTab] = useState('STUDENTS')
  const [search, setSearch] = useState('')
  const [sessionFilter, setSessionFilter] = useState('ALL')
  const [departmentFilter, setDepartmentFilter] = useState('ALL')
  const [branchFilter, setBranchFilter] = useState('ALL')
  const [classFilter, setClassFilter] = useState('ALL')
  const [semesterFilter, setSemesterFilter] = useState('ALL')
  const [statusFilter, setStatusFilter] = useState('ALL')
  const [exporting, setExporting] = useState(false)
  const [feedback, setFeedback] = useState({ type: '', text: '' })

  const deptMap = useMemo(() => new Map(departments.map((d) => [d.id, d])), [departments])
  const branchMap = useMemo(() => new Map(branches.map((b) => [b.id, b])), [branches])
  const sessionMap = useMemo(
    () => new Map(academicSessions.map((s) => [s.id, s])),
    [academicSessions]
  )
  const classMap = useMemo(() => new Map(classes.map((c) => [c.id, c])), [classes])
  const groupMap = useMemo(() => new Map(groups.map((g) => [g.id, g])), [groups])
  const subjectMap = useMemo(() => new Map(subjects.map((s) => [s.id, s])), [subjects])
  const facultyMap = useMemo(() => new Map(faculty.map((f) => [f.id, f])), [faculty])
  const studentMap = useMemo(() => new Map(students.map((s) => [s.id, s])), [students])

  const effectiveDeptFilter = isSuperAdmin ? departmentFilter : departments[0]?.id || 'ALL'

  const matchFilters = useCallback(
    (item) => {
      if (effectiveDeptFilter !== 'ALL') {
        const targetDeptCode = deptMap.get(effectiveDeptFilter)?.code
        if (item.departmentId && item.departmentId !== effectiveDeptFilter) return false
        if (
          !item.departmentId &&
          item.departmentCode &&
          targetDeptCode &&
          item.departmentCode !== targetDeptCode
        ) {
          return false
        }
      }
      if (sessionFilter !== 'ALL' && item.sessionId && item.sessionId !== sessionFilter)
        return false
      if (branchFilter !== 'ALL' && item.branchId && item.branchId !== branchFilter) return false
      if (classFilter !== 'ALL' && item.classId && item.classId !== classFilter) return false
      if (semesterFilter !== 'ALL' && item.semester && String(item.semester) !== semesterFilter) {
        return false
      }
      if (statusFilter === 'ACTIVE' && item.isActive === false) return false
      if (statusFilter === 'INACTIVE' && item.isActive === true) return false
      return true
    },
    [
      effectiveDeptFilter,
      deptMap,
      sessionFilter,
      branchFilter,
      classFilter,
      semesterFilter,
      statusFilter,
    ]
  )

  const scopedStudents = useMemo(() => {
    const q = search.trim().toLowerCase()
    return students.filter((s) => {
      if (!matchFilters(s)) return false
      if (!q) return true
      return [s.rollNumber, s.admissionNo, s.fullName, s.email]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(q)
    })
  }, [students, matchFilters, search])

  const scopedFaculty = useMemo(() => {
    const q = search.trim().toLowerCase()
    return faculty.filter((f) => {
      if (effectiveDeptFilter !== 'ALL' && f.departmentId !== effectiveDeptFilter) return false
      if (statusFilter === 'ACTIVE' && !f.isActive) return false
      if (statusFilter === 'INACTIVE' && f.isActive) return false
      if (!q) return true
      return [f.employeeCode, f.fullName, f.designation, f.email]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(q)
    })
  }, [faculty, effectiveDeptFilter, statusFilter, search])

  const scopedSubjects = useMemo(() => {
    const q = search.trim().toLowerCase()
    return subjects.filter((s) => {
      if (!matchFilters(s)) return false
      if (!q) return true
      return [s.code, s.name, s.subjectType].filter(Boolean).join(' ').toLowerCase().includes(q)
    })
  }, [subjects, matchFilters, search])

  const scopedAttendance = useMemo(() => {
    const q = search.trim().toLowerCase()
    return adminAttendanceRecords.filter((r) => {
      if (!matchFilters(r)) return false
      if (!q) return true
      const stu = studentMap.get(r.studentId)
      const sub = subjectMap.get(r.subjectId)
      return [stu?.rollNumber, stu?.fullName, sub?.code, sub?.name, r.status]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(q)
    })
  }, [adminAttendanceRecords, matchFilters, search, studentMap, subjectMap])

  const scopedAllocations = useMemo(() => {
    const q = search.trim().toLowerCase()
    return facultyAllocations.filter((a) => {
      if (!matchFilters(a)) return false
      if (!q) return true
      const sub = subjectMap.get(a.subjectId)
      const fac = facultyMap.get(a.facultyId)
      return [sub?.code, sub?.name, fac?.fullName, fac?.employeeCode]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(q)
    })
  }, [facultyAllocations, matchFilters, search, subjectMap, facultyMap])

  const unallocatedSubjects = useMemo(() => {
    const allocatedSubjectIds = new Set(
      scopedAllocations.filter((a) => a.isActive).map((a) => a.subjectId)
    )
    return scopedSubjects.filter((s) => s.isActive && !allocatedSubjectIds.has(s.id))
  }, [scopedSubjects, scopedAllocations])

  const summary = useMemo(() => {
    const isSummaryFormat = scopedAttendance.some((r) => typeof r.total === 'number')
    const present = isSummaryFormat
      ? scopedAttendance.reduce((sum, r) => sum + (r.present ?? 0), 0)
      : scopedAttendance.filter((r) => r.status === 'PRESENT').length
    const absent = isSummaryFormat
      ? scopedAttendance.reduce((sum, r) => sum + (r.absent ?? 0), 0)
      : scopedAttendance.filter((r) => r.status === 'ABSENT').length
    const eligible = present + absent
    const attPct = eligible > 0 ? `${((present / eligible) * 100).toFixed(1)}%` : 'N/A'

    return [
      { label: 'Departments', value: departments.length, icon: Building2 },
      {
        label: 'Students (Active)',
        value: `${scopedStudents.filter((s) => s.isActive).length} / ${scopedStudents.length}`,
        icon: Users,
      },
      {
        label: 'Faculty (Active)',
        value: `${scopedFaculty.filter((f) => f.isActive).length} / ${scopedFaculty.length}`,
        icon: UserCheck,
      },
      {
        label: 'Active Classes',
        value: classes.filter(
          (c) =>
            c.isActive && (effectiveDeptFilter === 'ALL' || c.departmentId === effectiveDeptFilter)
        ).length,
        icon: Layers,
      },
      {
        label: 'Active Subjects',
        value: scopedSubjects.filter((s) => s.isActive).length,
        icon: BookOpen,
      },
      {
        label: 'Active Allocations',
        value: scopedAllocations.filter((a) => a.isActive).length,
        icon: Briefcase,
      },
      {
        label: 'Attendance Rate',
        value: attPct,
        icon: ClipboardCheck,
      },
    ]
  }, [
    departments.length,
    scopedStudents,
    scopedFaculty,
    classes,
    effectiveDeptFilter,
    scopedSubjects,
    scopedAllocations,
    scopedAttendance,
  ])

  const handleExportActiveReport = async () => {
    setExporting(true)
    setFeedback({ type: '', text: '' })
    const filterLabel =
      effectiveDeptFilter === 'ALL'
        ? 'All'
        : deptMap.get(effectiveDeptFilter)?.code || departmentCode
    try {
      if (activeTab === 'STUDENTS') {
        const rows = scopedStudents.map((s) => ({
          ...s,
          departmentCode: deptMap.get(s.departmentId)?.code || '',
          branchCode: branchMap.get(s.branchId)?.code || '',
          sessionName: sessionMap.get(s.sessionId)?.name || '',
          sectionCode:
            classMap.get(s.classId)?.displayName || classMap.get(s.classId)?.sectionCode || '',
          enrolledSubjects: (s.enrolledSubjectIds || [])
            .map((id) => subjectMap.get(id)?.code)
            .filter(Boolean)
            .join(', '),
        }))
        await exportAdminStudentsWorkbook({ rows, filterLabel })
      } else if (activeTab === 'FACULTY') {
        await exportAdminReportWorkbook({
          reportType: 'Faculty_Report',
          sheetName: 'Faculty Report',
          filterLabel,
          columns: [
            { header: 'Employee Code', key: 'employeeCode', width: 16 },
            { header: 'Full Name', key: 'fullName', width: 24 },
            { header: 'Department', key: 'department', width: 14 },
            { header: 'Designation', key: 'designation', width: 20 },
            { header: 'Qualification', key: 'qualification', width: 22 },
            { header: 'Active Allocations', key: 'workload', width: 18 },
            { header: 'Status', key: 'status', width: 12 },
          ],
          rows: scopedFaculty.map((f) => ({
            employeeCode: f.employeeCode,
            fullName: f.fullName,
            department: deptMap.get(f.departmentId)?.code || '',
            designation: f.designation,
            qualification: f.qualification,
            workload: facultyAllocations.filter((a) => a.facultyId === f.id && a.isActive).length,
            status: f.isActive ? 'Active' : 'Inactive',
          })),
        })
      } else if (activeTab === 'ACADEMIC') {
        await exportAdminReportWorkbook({
          reportType: 'Academic_Subjects_Report',
          sheetName: 'Subjects & Offerings',
          filterLabel,
          columns: [
            { header: 'Subject Code', key: 'code', width: 16 },
            { header: 'Subject Name', key: 'name', width: 30 },
            { header: 'Department', key: 'department', width: 14 },
            { header: 'Semester', key: 'semester', width: 12 },
            { header: 'Type', key: 'subjectType', width: 14 },
            { header: 'Credits', key: 'credits', width: 10 },
            { header: 'Offerings', key: 'offerings', width: 12 },
            { header: 'Status', key: 'status', width: 12 },
          ],
          rows: scopedSubjects.map((s) => ({
            code: s.code,
            name: s.name,
            department: deptMap.get(s.departmentId)?.code || '',
            semester: s.semester,
            subjectType: s.subjectType,
            credits: s.credits,
            offerings: (s.offeredClassIds || []).length,
            status: s.isActive ? 'Active' : 'Inactive',
          })),
        })
      } else if (activeTab === 'ATTENDANCE') {
        await exportAdminAttendanceWorkbook({
          records: scopedAttendance.map((r) => ({
            attendanceDate: r.attendanceDate,
            rollNumber: studentMap.get(r.studentId)?.rollNumber || '',
            studentName: studentMap.get(r.studentId)?.fullName || '',
            departmentCode: deptMap.get(r.departmentId)?.code || '',
            classLabel: classMap.get(r.classId)?.displayName || '',
            groupLabel: r.groupId ? groupMap.get(r.groupId)?.name || '' : 'All',
            subjectLabel: subjectMap.get(r.subjectId)?.code || '',
            facultyName: facultyMap.get(r.facultyId)?.fullName || '',
            status: r.status,
            markedAt: r.markedAt,
          })),
          corrections: attendanceCorrections
            .filter((c) => effectiveDeptFilter === 'ALL' || c.departmentId === effectiveDeptFilter)
            .map((c) => ({
              correctedAt: c.correctedAt,
              attendanceDate: c.attendanceDate,
              rollNumber: studentMap.get(c.studentId)?.rollNumber || '',
              studentName: studentMap.get(c.studentId)?.fullName || '',
              classLabel: classMap.get(c.classId)?.displayName || '',
              subjectLabel: subjectMap.get(c.subjectId)?.code || '',
              previousStatus: c.previousStatus,
              correctedStatus: c.correctedStatus,
              reason: c.reason,
              correctedBy: c.correctedBy,
            })),
          filterLabel,
        })
      } else {
        await exportAdminReportWorkbook({
          reportType: 'Allocations_Report',
          sheetName: 'Faculty Allocations',
          filterLabel,
          columns: [
            { header: 'Subject', key: 'subject', width: 28 },
            { header: 'Class', key: 'classLabel', width: 18 },
            { header: 'Group', key: 'group', width: 12 },
            { header: 'Faculty', key: 'faculty', width: 24 },
            { header: 'Semester', key: 'semester', width: 12 },
            { header: 'Status', key: 'status', width: 12 },
          ],
          rows: scopedAllocations.map((a) => ({
            subject: `${subjectMap.get(a.subjectId)?.code || ''} — ${subjectMap.get(a.subjectId)?.name || ''}`,
            classLabel:
              classMap.get(a.classId)?.displayName || classMap.get(a.classId)?.sectionCode || '',
            group: a.groupId ? groupMap.get(a.groupId)?.name || '' : 'All',
            faculty: facultyMap.get(a.facultyId)?.fullName || '',
            semester: a.semester,
            status: a.isActive ? 'Active' : 'Inactive',
          })),
        })
      }
      setFeedback({ type: 'success', text: `Exported ${activeTab.toLowerCase()} report as .xlsx.` })
    } catch (err) {
      setFeedback({ type: 'error', text: err?.message || 'Unable to export report.' })
    } finally {
      setExporting(false)
    }
  }

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Reports & Analytics"
        description="Dynamic department-scoped institutional reports across students, faculty, academics, attendance, and allocations."
        icon={FileBarChart2}
        previewRole={previewRole}
        departmentCode={departmentCode}
        actions={
          <button
            type="button"
            disabled={exporting}
            onClick={handleExportActiveReport}
            className="inline-flex items-center gap-1.5 rounded-md bg-abes-maroon px-3.5 py-2 text-xs font-semibold text-white hover:bg-abes-maroon/90 disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" />
            {exporting ? 'Exporting...' : 'Export Current Report (.xlsx)'}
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

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {summary.map((card) => {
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
        {REPORT_TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`rounded-md px-3.5 py-2 text-xs font-semibold transition-colors ${
              activeTab === tab.id
                ? 'bg-abes-maroon text-white'
                : 'border border-abes-border bg-abes-surface text-abes-navy'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <AdminFilterBar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search active report..."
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
            id: 'branch',
            ariaLabel: 'Filter by branch',
            value: branchFilter,
            onChange: setBranchFilter,
            options: [
              { value: 'ALL', label: 'All Branches' },
              ...branches
                .filter(
                  (b) => effectiveDeptFilter === 'ALL' || b.departmentId === effectiveDeptFilter
                )
                .map((b) => ({ value: b.id, label: b.code })),
            ],
          },
          {
            id: 'class',
            ariaLabel: 'Filter by class',
            value: classFilter,
            onChange: setClassFilter,
            options: [
              { value: 'ALL', label: 'All Classes' },
              ...classes.map((c) => ({ value: c.id, label: c.displayName || c.sectionCode })),
            ],
          },
          {
            id: 'semester',
            ariaLabel: 'Filter by semester',
            value: semesterFilter,
            onChange: setSemesterFilter,
            options: [
              { value: 'ALL', label: 'All Semesters' },
              ...[1, 2, 3, 4, 5, 6, 7, 8].map((n) => ({
                value: String(n),
                label: `Semester ${n}`,
              })),
            ],
          },
          {
            id: 'status',
            ariaLabel: 'Filter by status',
            value: statusFilter,
            onChange: setStatusFilter,
            options: [
              { value: 'ALL', label: 'All Statuses' },
              { value: 'ACTIVE', label: 'Active Only' },
              { value: 'INACTIVE', label: 'Inactive Only' },
            ],
          },
        ]}
      />

      {activeTab === 'STUDENTS' && (
        <AdminDataTable
          loading={loading}
          rows={scopedStudents}
          emptyMessage="No student records match the selected filters."
          columns={[
            {
              key: 'student',
              header: 'Student',
              render: (r) => (
                <div>
                  <p className="font-semibold text-abes-navy">{r.fullName}</p>
                  <p className="text-xs text-abes-muted">
                    {r.rollNumber} • {r.admissionNo}
                  </p>
                </div>
              ),
            },
            {
              key: 'placement',
              header: 'Placement',
              render: (r) => (
                <span className="text-xs text-abes-navy">
                  {deptMap.get(r.departmentId)?.code} • {classMap.get(r.classId)?.sectionCode} (Sem{' '}
                  {r.semester})
                </span>
              ),
            },
            {
              key: 'status',
              header: 'Status',
              render: (r) => <StatusTextBadge isActive={r.isActive} />,
            },
          ]}
        />
      )}

      {activeTab === 'FACULTY' && (
        <AdminDataTable
          loading={loading}
          rows={scopedFaculty}
          emptyMessage="No faculty records match the selected filters."
          columns={[
            {
              key: 'faculty',
              header: 'Faculty',
              render: (r) => (
                <div>
                  <p className="font-semibold text-abes-navy">{r.fullName}</p>
                  <p className="text-xs text-abes-muted">
                    {r.employeeCode} • {r.designation}
                  </p>
                </div>
              ),
            },
            {
              key: 'dept',
              header: 'Department',
              render: (r) => (
                <span className="text-xs text-abes-navy">{deptMap.get(r.departmentId)?.code}</span>
              ),
            },
            {
              key: 'workload',
              header: 'Active Allocations',
              render: (r) => (
                <span className="text-xs font-semibold text-abes-maroon">
                  {facultyAllocations.filter((a) => a.facultyId === r.id && a.isActive).length}{' '}
                  alloc
                </span>
              ),
            },
            {
              key: 'status',
              header: 'Status',
              render: (r) => <StatusTextBadge isActive={r.isActive} />,
            },
          ]}
        />
      )}

      {activeTab === 'ACADEMIC' && (
        <AdminDataTable
          loading={loading}
          rows={scopedSubjects}
          emptyMessage="No subjects match the selected filters."
          columns={[
            {
              key: 'subject',
              header: 'Subject',
              render: (r) => (
                <div>
                  <p className="font-semibold text-abes-navy">
                    {r.code} — {r.name}
                  </p>
                  <p className="text-xs text-abes-muted">
                    {deptMap.get(r.departmentId)?.code} • Sem {r.semester} • {r.subjectType}
                  </p>
                </div>
              ),
            },
            {
              key: 'offerings',
              header: 'Class Offerings',
              render: (r) => (
                <span className="text-xs font-medium text-abes-navy">
                  {(r.offeredClassIds || []).length} class(es)
                </span>
              ),
            },
            {
              key: 'status',
              header: 'Status',
              render: (r) => <StatusTextBadge isActive={r.isActive} />,
            },
          ]}
        />
      )}

      {activeTab === 'ATTENDANCE' && (
        <AdminDataTable
          loading={loading}
          rows={scopedAttendance}
          emptyMessage="No attendance records match the selected filters."
          columns={[
            {
              key: 'student',
              header: 'Student',
              render: (r) => (
                <div>
                  <p className="font-semibold text-abes-navy">
                    {studentMap.get(r.studentId)?.fullName || r.studentId}
                  </p>
                  <p className="text-xs text-abes-muted">
                    {studentMap.get(r.studentId)?.rollNumber || ''}
                  </p>
                </div>
              ),
            },
            {
              key: 'subject',
              header: 'Subject & Date',
              render: (r) => (
                <span className="text-xs text-abes-navy">
                  {subjectMap.get(r.subjectId)?.code} • {r.attendanceDate}
                </span>
              ),
            },
            {
              key: 'status',
              header: 'Status',
              render: (r) => (
                <span className="text-xs font-semibold text-abes-navy">{r.status}</span>
              ),
            },
          ]}
        />
      )}

      {activeTab === 'ALLOCATIONS' && (
        <div className="space-y-4">
          <AdminDataTable
            loading={loading}
            rows={scopedAllocations}
            emptyMessage="No faculty allocations match the selected filters."
            columns={[
              {
                key: 'subject',
                header: 'Subject & Class',
                render: (r) => (
                  <div>
                    <p className="font-semibold text-abes-navy">
                      {subjectMap.get(r.subjectId)?.code} — {subjectMap.get(r.subjectId)?.name}
                    </p>
                    <p className="text-xs text-abes-muted">
                      {classMap.get(r.classId)?.displayName || classMap.get(r.classId)?.sectionCode}{' '}
                      • {r.groupId ? `Group ${groupMap.get(r.groupId)?.name}` : 'All'}
                    </p>
                  </div>
                ),
              },
              {
                key: 'faculty',
                header: 'Assigned Faculty',
                render: (r) => (
                  <span className="text-xs font-medium text-abes-navy">
                    {facultyMap.get(r.facultyId)?.fullName || r.facultyId}
                  </span>
                ),
              },
              {
                key: 'status',
                header: 'Status',
                render: (r) => <StatusTextBadge isActive={r.isActive} />,
              },
            ]}
          />

          <section className="rounded-2xl border border-abes-border bg-abes-surface p-5 shadow-xs">
            <h3 className="text-sm font-semibold text-abes-navy">
              Unallocated Active Subjects ({unallocatedSubjects.length})
            </h3>
            {unallocatedSubjects.length === 0 ? (
              <p className="mt-2 text-xs text-abes-muted">
                All active subjects in the current filter scope have at least one active faculty
                allocation.
              </p>
            ) : (
              <div className="mt-3 flex flex-wrap gap-2">
                {unallocatedSubjects.map((s) => (
                  <span
                    key={s.id}
                    className="rounded-md border border-abes-border bg-abes-bg px-2.5 py-1 text-xs font-medium text-abes-navy"
                  >
                    {s.code} — {s.name}
                  </span>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  )
}
