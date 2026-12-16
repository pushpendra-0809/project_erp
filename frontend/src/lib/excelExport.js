import { addSanitizedRow } from './spreadsheetSanitizer'

const XLSX_MIME_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'

async function createStyledWorkbook() {
  const ExcelJSModule = await import('exceljs')
  const ExcelJS = ExcelJSModule.default ?? ExcelJSModule
  const workbook = new ExcelJS.Workbook()
  workbook.creator = 'ABES Engineering College ERP'
  workbook.created = new Date()
  return workbook
}

function addStyledWorksheet(workbook, sheetName, columns, rows) {
  const safeSheetName = String(sheetName || 'Sheet1').slice(0, 31)
  const worksheet = workbook.addWorksheet(safeSheetName, {
    views: [{ state: 'frozen', ySplit: 1 }],
  })

  worksheet.columns = columns.map((col) => ({
    header: col.header,
    key: col.key,
    width: col.width ?? Math.max(14, String(col.header || '').length + 6),
  }))

  const headerRow = worksheet.getRow(1)
  headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 11 }
  headerRow.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF7A1C2B' },
  }
  headerRow.alignment = { vertical: 'middle', horizontal: 'left' }
  headerRow.height = 24

  rows.forEach((row) => {
    addSanitizedRow(worksheet, row)
  })

  if (columns.length > 0) {
    worksheet.autoFilter = {
      from: { row: 1, column: 1 },
      to: { row: 1, column: columns.length },
    }
  }

  return worksheet
}

async function downloadWorkbook(workbook, fileName) {
  const buffer = await workbook.xlsx.writeBuffer()
  const blob = new Blob([buffer], { type: XLSX_MIME_TYPE })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = fileName
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export async function buildAttendanceWorkbook({
  assignments = [],
  rosters = {},
  lockedAttendanceSessions = {},
  activeClassKey = '',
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
        present: att.present,
        absent: att.absent,
        exempt: att.exempt ?? 0,
        total: att.total,
        percentage: `${pct}%`,
      })
    })
  })

  const sessionRows = []
  Object.entries(lockedAttendanceSessions).forEach(([sessionKey, session]) => {
    const [datePart, slotPart, subjectPart, sectionPart] = sessionKey.split('::')
    Object.entries(session?.records ?? {}).forEach(([rollNumber, status]) => {
      sessionRows.push({
        date: session?.date || datePart || '-',
        timeSlot: session?.timeSlot || slotPart || '-',
        section: session?.section || sectionPart || '-',
        subjectCode: session?.subjectCode || subjectPart || '-',
        rollNumber,
        status,
      })
    })
  })

  const workbook = await createStyledWorkbook()

  addStyledWorksheet(
    workbook,
    'Attendance Summary',
    [
      { header: 'Roll Number', key: 'rollNumber', width: 16 },
      { header: 'Student Name', key: 'fullName', width: 24 },
      { header: 'Section', key: 'section', width: 12 },
      { header: 'Subject Code', key: 'subjectCode', width: 14 },
      { header: 'Subject Name', key: 'subjectName', width: 28 },
      { header: 'Type', key: 'type', width: 12 },
      { header: 'Present', key: 'present', width: 10 },
      { header: 'Absent', key: 'absent', width: 10 },
      { header: 'Exempt', key: 'exempt', width: 10 },
      { header: 'Total Conducted', key: 'total', width: 16 },
      { header: 'Attendance %', key: 'percentage', width: 14 },
    ],
    summaryRows
  )

  addStyledWorksheet(
    workbook,
    'Session Records',
    [
      { header: 'Date', key: 'date', width: 14 },
      { header: 'Time Slot', key: 'timeSlot', width: 18 },
      { header: 'Section', key: 'section', width: 12 },
      { header: 'Subject Code', key: 'subjectCode', width: 14 },
      { header: 'Roll Number', key: 'rollNumber', width: 16 },
      { header: 'Status', key: 'status', width: 12 },
    ],
    sessionRows
  )

  return workbook
}

export async function exportAttendanceWorkbook(params) {
  const workbook = await buildAttendanceWorkbook(params)
  const stamp = new Date().toISOString().slice(0, 10)
  const suffix = params?.activeClassKey
    ? `_${params.activeClassKey.replace('::', '_')}`
    : '_All_Classes'
  await downloadWorkbook(workbook, `ABES_Attendance${suffix}_${stamp}.xlsx`)
}

export async function buildAssignmentsWorkbook({ rows = [] }) {
  const workbook = await createStyledWorkbook()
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

  addStyledWorksheet(
    workbook,
    'Assignment Submissions',
    [
      { header: 'Assignment Title', key: 'assignmentTitle', width: 30 },
      { header: 'Section', key: 'section', width: 12 },
      { header: 'Subject Code', key: 'subjectCode', width: 14 },
      { header: 'Subject Name', key: 'subjectName', width: 28 },
      { header: 'Roll Number', key: 'rollNumber', width: 16 },
      { header: 'Student Name', key: 'studentName', width: 24 },
      { header: 'Submission Status', key: 'status', width: 18 },
      { header: 'Submitted At', key: 'submittedAt', width: 22 },
      { header: 'Late Submission', key: 'isLate', width: 16 },
      { header: 'Obtained Marks', key: 'obtainedMarks', width: 15 },
      { header: 'Max Marks', key: 'maxMarks', width: 12 },
      { header: 'Grade', key: 'grade', width: 10 },
      { header: 'Evaluation Published', key: 'evaluationPublished', width: 20 },
      { header: 'Teacher Feedback', key: 'feedback', width: 34 },
    ],
    mapped
  )

  return workbook
}

export async function exportAssignmentsWorkbook({ rows = [], filterLabel = 'Filtered' }) {
  const workbook = await buildAssignmentsWorkbook({ rows })
  const stamp = new Date().toISOString().slice(0, 10)
  const safeLabel = filterLabel.replace(/[^a-zA-Z0-9_-]+/g, '_')
  await downloadWorkbook(workbook, `ABES_Assignments_${safeLabel}_${stamp}.xlsx`)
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

  const workbook = await createStyledWorkbook()
  addStyledWorksheet(
    workbook,
    'Student Master List',
    [
      { header: 'Roll Number', key: 'rollNumber', width: 16 },
      { header: 'Admission No', key: 'admissionNo', width: 16 },
      { header: 'Full Name', key: 'fullName', width: 24 },
      { header: 'Email', key: 'email', width: 28 },
      { header: 'Phone', key: 'phone', width: 16 },
      { header: 'Department', key: 'departmentCode', width: 14 },
      { header: 'Branch', key: 'branchCode', width: 14 },
      { header: 'Session', key: 'sessionName', width: 16 },
      { header: 'Year', key: 'academicYear', width: 12 },
      { header: 'Semester', key: 'semester', width: 12 },
      { header: 'Class / Section', key: 'sectionCode', width: 16 },
      { header: 'Group', key: 'groupName', width: 12 },
      { header: 'Enrolled Subjects', key: 'enrolledSubjects', width: 24 },
      { header: 'Status', key: 'status', width: 12 },
    ],
    mapped
  )

  const stamp = new Date().toISOString().slice(0, 10)
  const safeLabel = filterLabel.replace(/[^a-zA-Z0-9_-]+/g, '_')
  await downloadWorkbook(workbook, `ABES_Admin_Students_${safeLabel}_${stamp}.xlsx`)
}

export async function exportAdminAttendanceWorkbook({
  records = [],
  corrections = [],
  filterLabel = 'All',
}) {
  const workbook = await createStyledWorkbook()

  addStyledWorksheet(
    workbook,
    'Attendance Records',
    [
      { header: 'Date', key: 'attendanceDate', width: 14 },
      { header: 'Roll Number', key: 'rollNumber', width: 16 },
      { header: 'Student Name', key: 'studentName', width: 24 },
      { header: 'Department', key: 'departmentCode', width: 14 },
      { header: 'Class / Section', key: 'classLabel', width: 16 },
      { header: 'Group', key: 'groupLabel', width: 12 },
      { header: 'Subject', key: 'subjectLabel', width: 24 },
      { header: 'Faculty', key: 'facultyName', width: 22 },
      { header: 'Status', key: 'status', width: 12 },
      { header: 'Marked At', key: 'markedAt', width: 22 },
    ],
    records
  )

  addStyledWorksheet(
    workbook,
    'Correction History',
    [
      { header: 'Corrected At', key: 'correctedAt', width: 22 },
      { header: 'Attendance Date', key: 'attendanceDate', width: 16 },
      { header: 'Roll Number', key: 'rollNumber', width: 16 },
      { header: 'Student Name', key: 'studentName', width: 24 },
      { header: 'Class', key: 'classLabel', width: 14 },
      { header: 'Subject', key: 'subjectLabel', width: 24 },
      { header: 'Previous', key: 'previousStatus', width: 12 },
      { header: 'Corrected', key: 'correctedStatus', width: 12 },
      { header: 'Reason', key: 'reason', width: 32 },
      { header: 'Corrected By', key: 'correctedBy', width: 22 },
    ],
    corrections
  )

  const stamp = new Date().toISOString().slice(0, 10)
  const safeLabel = filterLabel.replace(/[^a-zA-Z0-9_-]+/g, '_')
  await downloadWorkbook(workbook, `ABES_Admin_Attendance_${safeLabel}_${stamp}.xlsx`)
}

export async function exportAdminReportWorkbook({
  reportType = 'Report',
  sheetName = 'Report',
  columns = [],
  rows = [],
  filterLabel = 'All',
}) {
  const workbook = await createStyledWorkbook()
  addStyledWorksheet(workbook, sheetName, columns, rows)
  const stamp = new Date().toISOString().slice(0, 10)
  const safeType = reportType.replace(/[^a-zA-Z0-9_-]+/g, '_')
  const safeLabel = filterLabel.replace(/[^a-zA-Z0-9_-]+/g, '_')
  await downloadWorkbook(workbook, `ABES_Admin_${safeType}_${safeLabel}_${stamp}.xlsx`)
}
