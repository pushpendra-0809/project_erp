import { addSanitizedRow, sanitizeSpreadsheetCell } from './spreadsheetSanitizer'

export { sanitizeSpreadsheetCell }

function triggerWorkbookDownload(buffer, fileName) {
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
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

function styleHeaderRow(worksheet, headerFillHex = '702438') {
  const headerRow = worksheet.getRow(1)
  headerRow.height = 24
  headerRow.eachCell((cell) => {
    cell.value = sanitizeSpreadsheetCell(cell.value)
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 11 }
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: `FF${headerFillHex}` },
    }
    cell.alignment = { vertical: 'middle', horizontal: 'left', wrapText: true }
    cell.border = {
      bottom: { style: 'thin', color: { argb: 'FFD8CFC0' } },
    }
  })

  worksheet.views = [{ state: 'frozen', ySplit: 1 }]
  if (worksheet.columnCount > 0) {
    const lastColLetter = worksheet.getColumn(worksheet.columnCount).letter
    worksheet.autoFilter = {
      from: 'A1',
      to: `${lastColLetter}${Math.max(1, worksheet.rowCount)}`,
    }
  }
}

/**
 * Exports Attendance Summary + Session-wise Records as a genuine `.xlsx` workbook.
 * Dynamically imports `exceljs` only when triggered.
 */
export async function exportAttendanceWorkbook({
  assignments = [],
  rosters = {},
  lockedAttendanceSessions = {},
  activeClassKey = '',
  activeTimeSlot = '',
  activeDate = '',
}) {
  const ExcelJS = (await import('exceljs')).default
  const workbook = new ExcelJS.Workbook()
  workbook.creator = 'ABES Engineering College ERP'
  workbook.created = new Date()

  // Sheet 1: Cumulative Attendance Summary
  const summarySheet = workbook.addWorksheet('Attendance Summary')
  summarySheet.columns = [
    { header: 'Roll Number', key: 'rollNumber', width: 18 },
    { header: 'Student Name', key: 'fullName', width: 24 },
    { header: 'Section', key: 'section', width: 12 },
    { header: 'Subject Code', key: 'subjectCode', width: 14 },
    { header: 'Subject Name', key: 'subjectName', width: 34 },
    { header: 'Type', key: 'type', width: 10 },
    { header: 'Present', key: 'present', width: 10 },
    { header: 'Absent', key: 'absent', width: 10 },
    { header: 'Exempt', key: 'exempt', width: 10 },
    { header: 'Total Conducted', key: 'total', width: 16 },
    { header: 'Attendance %', key: 'percentage', width: 14 },
  ]

  const targetAssignments = activeClassKey
    ? assignments.filter((a) => `${a.section}::${a.subjectCode}` === activeClassKey)
    : assignments

  targetAssignments.forEach((assignment) => {
    const key = `${assignment.section}::${assignment.subjectCode}`
    const students = rosters[key] ?? []
    students.forEach((student) => {
      const att = student.attendance ?? { present: 0, absent: 0, total: 0, exempt: 0 }
      const pct = att.total > 0 ? Number(((att.present / att.total) * 100).toFixed(2)) : 0
      addSanitizedRow(summarySheet, {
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
  styleHeaderRow(summarySheet, '702438')

  // Sheet 2: Session-wise Attendance Records
  const sessionSheet = workbook.addWorksheet('Session Records')
  sessionSheet.columns = [
    { header: 'Date', key: 'date', width: 14 },
    { header: 'Time Slot', key: 'timeSlot', width: 18 },
    { header: 'Section', key: 'section', width: 12 },
    { header: 'Subject Code', key: 'subjectCode', width: 14 },
    { header: 'Subject Name', key: 'subjectName', width: 32 },
    { header: 'Roll Number', key: 'rollNumber', width: 18 },
    { header: 'Student Name', key: 'fullName', width: 24 },
    { header: 'Marked Status', key: 'status', width: 14 },
    { header: 'Locked At', key: 'lockedAt', width: 24 },
  ]

  const assignmentMap = new Map(assignments.map((a) => [`${a.section}::${a.subjectCode}`, a]))

  Object.entries(lockedAttendanceSessions).forEach(([sessionKey, session]) => {
    const [section, subjectCode, date, timeSlot] = sessionKey.split('::')
    const classKey = `${section}::${subjectCode}`
    if (activeClassKey && classKey !== activeClassKey) return
    if (activeDate && date !== activeDate) return
    if (activeTimeSlot && timeSlot !== activeTimeSlot) return

    const assignment = assignmentMap.get(classKey)
    const roster = rosters[classKey] ?? []
    const studentNameMap = new Map(roster.map((s) => [s.rollNumber, s.fullName]))

    Object.entries(session.records ?? {}).forEach(([rollNumber, status]) => {
      addSanitizedRow(sessionSheet, {
        date: session.date || date,
        timeSlot: session.timeSlot || timeSlot || '—',
        section,
        subjectCode,
        subjectName: assignment?.subjectName || subjectCode,
        rollNumber,
        fullName: studentNameMap.get(rollNumber) || rollNumber,
        status,
        lockedAt: session.lockedAt ? new Date(session.lockedAt).toLocaleString() : '—',
      })
    })
  })
  styleHeaderRow(sessionSheet, '172D4A')

  const buffer = await workbook.xlsx.writeBuffer()
  const stamp = new Date().toISOString().slice(0, 10)
  const suffix = activeClassKey ? `_${activeClassKey.replace('::', '_')}` : '_All_Classes'
  triggerWorkbookDownload(buffer, `ABES_Attendance${suffix}_${stamp}.xlsx`)
}

/**
 * Exports Assignment & Evaluation records as a genuine `.xlsx` workbook.
 * Dynamically imports `exceljs` only when triggered.
 */
export async function exportAssignmentsWorkbook({ rows = [], filterLabel = 'Filtered' }) {
  const ExcelJS = (await import('exceljs')).default
  const workbook = new ExcelJS.Workbook()
  workbook.creator = 'ABES Engineering College ERP'
  workbook.created = new Date()

  const sheet = workbook.addWorksheet('Assignment Submissions')
  sheet.columns = [
    { header: 'Assignment Title', key: 'assignmentTitle', width: 30 },
    { header: 'Section', key: 'section', width: 12 },
    { header: 'Subject Code', key: 'subjectCode', width: 14 },
    { header: 'Subject Name', key: 'subjectName', width: 30 },
    { header: 'Roll Number', key: 'rollNumber', width: 18 },
    { header: 'Student Name', key: 'studentName', width: 22 },
    { header: 'Submission Status', key: 'status', width: 18 },
    { header: 'Submitted At', key: 'submittedAt', width: 22 },
    { header: 'Late Submission', key: 'isLate', width: 16 },
    { header: 'Obtained Marks', key: 'obtainedMarks', width: 15 },
    { header: 'Max Marks', key: 'maxMarks', width: 12 },
    { header: 'Grade', key: 'grade', width: 10 },
    { header: 'Evaluation Published', key: 'evaluationPublished', width: 20 },
    { header: 'Teacher Feedback', key: 'feedback', width: 34 },
  ]

  rows.forEach((row) => {
    addSanitizedRow(sheet, {
      assignmentTitle: row.assignmentTitle,
      section: row.section,
      subjectCode: row.subjectCode,
      subjectName: row.subjectName,
      rollNumber: row.rollNumber,
      studentName: row.studentName,
      status: row.status,
      submittedAt: row.submittedAt ? new Date(row.submittedAt).toLocaleString() : '—',
      isLate: row.isLate ? 'Yes' : 'No',
      obtainedMarks:
        row.obtainedMarks !== null && row.obtainedMarks !== undefined ? row.obtainedMarks : '—',
      maxMarks: row.maxMarks,
      grade: row.grade || '—',
      evaluationPublished: row.evaluationPublished ? 'Published' : 'Unpublished',
      feedback: row.feedback || '—',
    })
  })

  styleHeaderRow(sheet, '702438')

  const buffer = await workbook.xlsx.writeBuffer()
  const stamp = new Date().toISOString().slice(0, 10)
  const safeLabel = filterLabel.replace(/[^a-zA-Z0-9_-]+/g, '_')
  triggerWorkbookDownload(buffer, `ABES_Assignments_${safeLabel}_${stamp}.xlsx`)
}

/**
 * Exports Admin Student Master List as a genuine `.xlsx` workbook.
 * Dynamically imports `exceljs` only when triggered.
 */
export async function exportAdminStudentsWorkbook({ rows = [], filterLabel = 'All' }) {
  const ExcelJS = (await import('exceljs')).default
  const workbook = new ExcelJS.Workbook()
  workbook.creator = 'ABES Engineering College ERP'
  workbook.created = new Date()

  const sheet = workbook.addWorksheet('Student Master List')
  sheet.columns = [
    { header: 'Roll Number', key: 'rollNumber', width: 18 },
    { header: 'Admission No', key: 'admissionNo', width: 18 },
    { header: 'Full Name', key: 'fullName', width: 24 },
    { header: 'Email', key: 'email', width: 28 },
    { header: 'Phone', key: 'phone', width: 16 },
    { header: 'Department', key: 'departmentCode', width: 14 },
    { header: 'Branch', key: 'branchCode', width: 16 },
    { header: 'Session', key: 'sessionName', width: 18 },
    { header: 'Year', key: 'academicYear', width: 10 },
    { header: 'Semester', key: 'semester', width: 10 },
    { header: 'Class / Section', key: 'sectionCode', width: 16 },
    { header: 'Group', key: 'groupName', width: 10 },
    { header: 'Enrolled Subjects', key: 'enrolledSubjects', width: 28 },
    { header: 'Status', key: 'status', width: 12 },
  ]

  rows.forEach((row) => {
    addSanitizedRow(sheet, {
      rollNumber: row.rollNumber,
      admissionNo: row.admissionNo,
      fullName: row.fullName,
      email: row.email,
      phone: row.phone || '—',
      departmentCode: row.departmentCode,
      branchCode: row.branchCode,
      sessionName: row.sessionName,
      academicYear: `Year ${row.academicYear}`,
      semester: `Sem ${row.semester}`,
      sectionCode: row.sectionCode,
      groupName: row.groupName || '—',
      enrolledSubjects: row.enrolledSubjects || '—',
      status: row.isActive ? 'Active' : 'Inactive',
    })
  })

  styleHeaderRow(sheet, '702438')

  const buffer = await workbook.xlsx.writeBuffer()
  const stamp = new Date().toISOString().slice(0, 10)
  const safeLabel = filterLabel.replace(/[^a-zA-Z0-9_-]+/g, '_')
  triggerWorkbookDownload(buffer, `ABES_Admin_Students_${safeLabel}_${stamp}.xlsx`)
}

/**
 * Exports Admin Attendance Records + Audited Correction History as a `.xlsx` workbook.
 */
export async function exportAdminAttendanceWorkbook({
  records = [],
  corrections = [],
  filterLabel = 'All',
}) {
  const ExcelJS = (await import('exceljs')).default
  const workbook = new ExcelJS.Workbook()
  workbook.creator = 'ABES Engineering College ERP'
  workbook.created = new Date()

  const recSheet = workbook.addWorksheet('Attendance Records')
  recSheet.columns = [
    { header: 'Date', key: 'attendanceDate', width: 14 },
    { header: 'Roll Number', key: 'rollNumber', width: 16 },
    { header: 'Student Name', key: 'studentName', width: 24 },
    { header: 'Department', key: 'departmentCode', width: 12 },
    { header: 'Class / Section', key: 'classLabel', width: 18 },
    { header: 'Group', key: 'groupLabel', width: 10 },
    { header: 'Subject', key: 'subjectLabel', width: 28 },
    { header: 'Faculty', key: 'facultyName', width: 22 },
    { header: 'Status', key: 'status', width: 12 },
    { header: 'Marked At', key: 'markedAt', width: 22 },
  ]
  records.forEach((r) => addSanitizedRow(recSheet, r))
  styleHeaderRow(recSheet, '702438')

  const corrSheet = workbook.addWorksheet('Correction History')
  corrSheet.columns = [
    { header: 'Corrected At', key: 'correctedAt', width: 22 },
    { header: 'Attendance Date', key: 'attendanceDate', width: 15 },
    { header: 'Roll Number', key: 'rollNumber', width: 16 },
    { header: 'Student Name', key: 'studentName', width: 22 },
    { header: 'Class', key: 'classLabel', width: 16 },
    { header: 'Subject', key: 'subjectLabel', width: 24 },
    { header: 'Previous', key: 'previousStatus', width: 12 },
    { header: 'Corrected', key: 'correctedStatus', width: 12 },
    { header: 'Reason', key: 'reason', width: 32 },
    { header: 'Corrected By', key: 'correctedBy', width: 24 },
  ]
  corrections.forEach((c) => addSanitizedRow(corrSheet, c))
  styleHeaderRow(corrSheet, '172D4A')

  const buffer = await workbook.xlsx.writeBuffer()
  const stamp = new Date().toISOString().slice(0, 10)
  const safeLabel = filterLabel.replace(/[^a-zA-Z0-9_-]+/g, '_')
  triggerWorkbookDownload(buffer, `ABES_Admin_Attendance_${safeLabel}_${stamp}.xlsx`)
}

/**
 * Exports any scoped Admin Report dataset as a genuine `.xlsx` workbook.
 */
export async function exportAdminReportWorkbook({
  reportType = 'Report',
  sheetName = 'Report',
  columns = [],
  rows = [],
  filterLabel = 'All',
}) {
  const ExcelJS = (await import('exceljs')).default
  const workbook = new ExcelJS.Workbook()
  workbook.creator = 'ABES Engineering College ERP'
  workbook.created = new Date()

  const sheet = workbook.addWorksheet(sheetName.slice(0, 31))
  sheet.columns = columns.map((col) => ({
    ...col,
    header: sanitizeSpreadsheetCell(col.header),
  }))
  rows.forEach((row) => addSanitizedRow(sheet, row))
  styleHeaderRow(sheet, '702438')

  const buffer = await workbook.xlsx.writeBuffer()
  const stamp = new Date().toISOString().slice(0, 10)
  const safeType = reportType.replace(/[^a-zA-Z0-9_-]+/g, '_')
  const safeLabel = filterLabel.replace(/[^a-zA-Z0-9_-]+/g, '_')
  triggerWorkbookDownload(buffer, `ABES_Admin_${safeType}_${safeLabel}_${stamp}.xlsx`)
}
