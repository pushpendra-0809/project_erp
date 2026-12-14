import { sanitizeSpreadsheetCell } from './spreadsheetSanitizer'

export { sanitizeSpreadsheetCell }

function escapeCsvCell(value) {
  if (value === null || value === undefined) return ''
  const neutralized = sanitizeSpreadsheetCell(value)
  const safe = typeof neutralized === 'string' ? neutralized : String(neutralized)
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`
  }
  return safe
}

function buildCsvSection(title, columns, rows) {
  const safeTitle = escapeCsvCell(`# ${title}`)
  const headerLine = columns.map((col) => escapeCsvCell(col.header)).join(',')
  const dataLines = rows.map((row) => columns.map((col) => escapeCsvCell(row?.[col.key])).join(','))
  return [safeTitle, headerLine, ...dataLines].join('\r\n')
}

function triggerCsvDownload(csvText, fileName) {
  const blob = new Blob([`\uFEFF${csvText}`], {
    type: 'text/csv;charset=utf-8;',
  })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = fileName
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/**
 * Exports Attendance Summary + Session-wise Records as a sanitized CSV file.
 */
export async function exportAttendanceWorkbook({
  assignments = [],
  rosters = {},
  lockedAttendanceSessions = {},
  activeClassKey = '',
  activeTimeSlot = '',
  activeDate = '',
}) {
  const targetAssignments = activeClassKey
    ? assignments.filter((a) => `${a.section}::${a.subjectCode}` === activeClassKey)
    : assignments

  const summaryRows = []
  targetAssignments.forEach((assignment) => {
    const key = `${assignment.section}::${assignment.subjectCode}`
    const students = rosters[key] ?? []
    students.forEach((student) => {
      const att = student.attendance ?? { present: 0, absent: 0, total: 0, exempt: 0 }
      const pct = att.total > 0 ? Number(((att.present / att.total) * 100).toFixed(2)) : 0
      summaryRows.push({
        rollNumber: student.rollNumber,
        fullName: student.fullName,
        section: assignment.section,
        subjectCode: assignment.subjectCode,
        subjectName: assignment.subjectName,
        type: assignment.type,
        present: att.present ?? 0,
        absent: att.absent ?? 0,
        exempt: att.exempt ?? 0,
        total: att.total ?? 0,
        percentage: `${pct}%`,
      })
    })
  })

  const sessionRows = []
  Object.entries(lockedAttendanceSessions).forEach(([sessionKey, session]) => {
    const parts = sessionKey.split('::')
    const sectionPart = session?.section || parts[0] || '-'
    const subjectPart = session?.subjectCode || parts[1] || '-'
    const datePart = session?.date || parts[2] || '-'
    const slotPart = session?.timeSlot || parts[3] || '-'
    if (activeClassKey && `${sectionPart}::${subjectPart}` !== activeClassKey) return
    if (activeDate && datePart !== activeDate) return
    if (activeTimeSlot && slotPart !== activeTimeSlot) return

    Object.entries(session?.records ?? {}).forEach(([rollNumber, status]) => {
      sessionRows.push({
        date: datePart,
        timeSlot: slotPart,
        section: sectionPart,
        subjectCode: subjectPart,
        rollNumber,
        status,
      })
    })
  })

  const summaryCsv = buildCsvSection(
    'Attendance Summary',
    [
      { header: 'Roll Number', key: 'rollNumber' },
      { header: 'Student Name', key: 'fullName' },
      { header: 'Section', key: 'section' },
      { header: 'Subject Code', key: 'subjectCode' },
      { header: 'Subject Name', key: 'subjectName' },
      { header: 'Type', key: 'type' },
      { header: 'Present', key: 'present' },
      { header: 'Absent', key: 'absent' },
      { header: 'Exempt', key: 'exempt' },
      { header: 'Total Conducted', key: 'total' },
      { header: 'Attendance %', key: 'percentage' },
    ],
    summaryRows
  )

  const sessionCsv = buildCsvSection(
    'Session Records',
    [
      { header: 'Date', key: 'date' },
      { header: 'Time Slot', key: 'timeSlot' },
      { header: 'Section', key: 'section' },
      { header: 'Subject Code', key: 'subjectCode' },
      { header: 'Roll Number', key: 'rollNumber' },
      { header: 'Status', key: 'status' },
    ],
    sessionRows
  )

  const stamp = new Date().toISOString().slice(0, 10)
  const suffix = activeClassKey ? `_${activeClassKey.replace('::', '_')}` : '_All_Classes'
  triggerCsvDownload(`${summaryCsv}\r\n\r\n${sessionCsv}`, `ABES_Attendance${suffix}_${stamp}.csv`)
}

export async function exportAssignmentsWorkbook({ rows = [], filterLabel = 'Filtered' }) {
  const mapped = rows.map((row) => ({
    assignmentTitle: row.assignmentTitle,
    section: row.section,
    subjectCode: row.subjectCode,
    subjectName: row.subjectName,
    rollNumber: row.rollNumber,
    studentName: row.studentName,
    status: row.status,
    submittedAt: row.submittedAt ? new Date(row.submittedAt).toLocaleString() : '-',
    isLate: row.isLate ? 'Yes' : 'No',
    obtainedMarks:
      row.obtainedMarks !== null && row.obtainedMarks !== undefined ? row.obtainedMarks : '-',
    maxMarks: row.maxMarks,
    grade: row.grade || '-',
    evaluationPublished: row.evaluationPublished ? 'Published' : 'Unpublished',
    feedback: row.feedback || '-',
  }))

  const csv = buildCsvSection(
    'Assignment Submissions',
    [
      { header: 'Assignment Title', key: 'assignmentTitle' },
      { header: 'Section', key: 'section' },
      { header: 'Subject Code', key: 'subjectCode' },
      { header: 'Subject Name', key: 'subjectName' },
      { header: 'Roll Number', key: 'rollNumber' },
      { header: 'Student Name', key: 'studentName' },
      { header: 'Submission Status', key: 'status' },
      { header: 'Submitted At', key: 'submittedAt' },
      { header: 'Late Submission', key: 'isLate' },
      { header: 'Obtained Marks', key: 'obtainedMarks' },
      { header: 'Max Marks', key: 'maxMarks' },
      { header: 'Grade', key: 'grade' },
      { header: 'Evaluation Published', key: 'evaluationPublished' },
      { header: 'Teacher Feedback', key: 'feedback' },
    ],
    mapped
  )

  const stamp = new Date().toISOString().slice(0, 10)
  const safeLabel = filterLabel.replace(/[^a-zA-Z0-9_-]+/g, '_')
  triggerCsvDownload(csv, `ABES_Assignments_${safeLabel}_${stamp}.csv`)
}

export async function exportAdminStudentsWorkbook({ rows = [], filterLabel = 'All' }) {
  const mapped = rows.map((row) => ({
    rollNumber: row.rollNumber,
    admissionNo: row.admissionNo,
    fullName: row.fullName,
    email: row.email,
    phone: row.phone || '-',
    departmentCode: row.departmentCode,
    branchCode: row.branchCode,
    sessionName: row.sessionName,
    academicYear: `Year ${row.academicYear}`,
    semester: `Sem ${row.semester}`,
    sectionCode: row.sectionCode,
    groupName: row.groupName || '-',
    enrolledSubjects: row.enrolledSubjects || '-',
    status: row.isActive ? 'Active' : 'Inactive',
  }))

  const csv = buildCsvSection(
    'Student Master List',
    [
      { header: 'Roll Number', key: 'rollNumber' },
      { header: 'Admission No', key: 'admissionNo' },
      { header: 'Full Name', key: 'fullName' },
      { header: 'Email', key: 'email' },
      { header: 'Phone', key: 'phone' },
      { header: 'Department', key: 'departmentCode' },
      { header: 'Branch', key: 'branchCode' },
      { header: 'Session', key: 'sessionName' },
      { header: 'Year', key: 'academicYear' },
      { header: 'Semester', key: 'semester' },
      { header: 'Class / Section', key: 'sectionCode' },
      { header: 'Group', key: 'groupName' },
      { header: 'Enrolled Subjects', key: 'enrolledSubjects' },
      { header: 'Status', key: 'status' },
    ],
    mapped
  )

  const stamp = new Date().toISOString().slice(0, 10)
  const safeLabel = filterLabel.replace(/[^a-zA-Z0-9_-]+/g, '_')
  triggerCsvDownload(csv, `ABES_Admin_Students_${safeLabel}_${stamp}.csv`)
}

export async function exportAdminAttendanceWorkbook({
  records = [],
  corrections = [],
  filterLabel = 'All',
}) {
  const recCsv = buildCsvSection(
    'Attendance Records',
    [
      { header: 'Date', key: 'attendanceDate' },
      { header: 'Roll Number', key: 'rollNumber' },
      { header: 'Student Name', key: 'studentName' },
      { header: 'Department', key: 'departmentCode' },
      { header: 'Class / Section', key: 'classLabel' },
      { header: 'Group', key: 'groupLabel' },
      { header: 'Subject', key: 'subjectLabel' },
      { header: 'Faculty', key: 'facultyName' },
      { header: 'Status', key: 'status' },
      { header: 'Marked At', key: 'markedAt' },
    ],
    records
  )

  const corrCsv = buildCsvSection(
    'Correction History',
    [
      { header: 'Corrected At', key: 'correctedAt' },
      { header: 'Attendance Date', key: 'attendanceDate' },
      { header: 'Roll Number', key: 'rollNumber' },
      { header: 'Student Name', key: 'studentName' },
      { header: 'Class', key: 'classLabel' },
      { header: 'Subject', key: 'subjectLabel' },
      { header: 'Previous', key: 'previousStatus' },
      { header: 'Corrected', key: 'correctedStatus' },
      { header: 'Reason', key: 'reason' },
      { header: 'Corrected By', key: 'correctedBy' },
    ],
    corrections
  )

  const stamp = new Date().toISOString().slice(0, 10)
  const safeLabel = filterLabel.replace(/[^a-zA-Z0-9_-]+/g, '_')
  triggerCsvDownload(
    `${recCsv}\r\n\r\n${corrCsv}`,
    `ABES_Admin_Attendance_${safeLabel}_${stamp}.csv`
  )
}

export async function exportAdminReportWorkbook({
  reportType = 'Report',
  sheetName = 'Report',
  columns = [],
  rows = [],
  filterLabel = 'All',
}) {
  const csv = buildCsvSection(sheetName.slice(0, 31), columns, rows)
  const stamp = new Date().toISOString().slice(0, 10)
  const safeType = reportType.replace(/[^a-zA-Z0-9_-]+/g, '_')
  const safeLabel = filterLabel.replace(/[^a-zA-Z0-9_-]+/g, '_')
  triggerCsvDownload(csv, `ABES_Admin_${safeType}_${safeLabel}_${stamp}.csv`)
}
