<<<<<<< HEAD
import { addSanitizedRow, sanitizeSpreadsheetCell } from './spreadsheetSanitizer'

export { sanitizeSpreadsheetCell }

function triggerWorkbookDownload(buffer, fileName) {
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
=======
function escapeCsvCell(value) {
  const raw = value === null || value === undefined ? '' : String(value)
  // Prevent CSV/Excel formula injection (=, +, -, @, tab, CR)
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`
  }
  return safe
}

function buildCsvSection(title, columns, rows) {
  const headerLine = columns.map((col) => escapeCsvCell(col.header)).join(',')
  const dataLines = rows.map((row) => columns.map((col) => escapeCsvCell(row?.[col.key])).join(','))
  return [`# ${title}`, headerLine, ...dataLines].join('\r\n')
}

function triggerCsvDownload(csvText, fileName) {
  const blob = new Blob([`\uFEFF${csvText}`], {
    type: 'text/csv;charset=utf-8;',
>>>>>>> 99f754f41b6fd301ad5c516342630d19f9950bd9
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

<<<<<<< HEAD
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
=======
>>>>>>> 99f754f41b6fd301ad5c516342630d19f9950bd9
export async function exportAttendanceWorkbook({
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
<<<<<<< HEAD
      addSanitizedRow(summarySheet, {
=======
      summaryRows.push({
>>>>>>> 99f754f41b6fd301ad5c516342630d19f9950bd9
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
<<<<<<< HEAD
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
=======
    const [datePart, slotPart, subjectPart, sectionPart] = sessionKey.split('::')
    Object.entries(session?.records ?? {}).forEach(([rollNumber, status]) => {
      sessionRows.push({
        date: session?.date || datePart || '-',
        timeSlot: session?.timeSlot || slotPart || '-',
        section: session?.section || sectionPart || '-',
        subjectCode: session?.subjectCode || subjectPart || '-',
>>>>>>> 99f754f41b6fd301ad5c516342630d19f9950bd9
        rollNumber,
        status,
<<<<<<< HEAD
        lockedAt: session.lockedAt ? new Date(session.lockedAt).toLocaleString() : '—',
=======
>>>>>>> 99f754f41b6fd301ad5c516342630d19f9950bd9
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

<<<<<<< HEAD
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
=======
>>>>>>> 99f754f41b6fd301ad5c516342630d19f9950bd9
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

<<<<<<< HEAD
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
=======
>>>>>>> 99f754f41b6fd301ad5c516342630d19f9950bd9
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

<<<<<<< HEAD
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
=======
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

>>>>>>> 99f754f41b6fd301ad5c516342630d19f9950bd9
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
<<<<<<< HEAD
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
=======
  const csv = buildCsvSection(sheetName.slice(0, 31), columns, rows)
>>>>>>> 99f754f41b6fd301ad5c516342630d19f9950bd9
  const stamp = new Date().toISOString().slice(0, 10)
  const safeType = reportType.replace(/[^a-zA-Z0-9_-]+/g, '_')
  const safeLabel = filterLabel.replace(/[^a-zA-Z0-9_-]+/g, '_')
  triggerCsvDownload(csv, `ABES_Admin_${safeType}_${safeLabel}_${stamp}.csv`)
}
