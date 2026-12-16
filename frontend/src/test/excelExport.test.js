import ExcelJS from 'exceljs'
import { vi } from 'vitest'
import { exportAssignmentsWorkbook, exportAttendanceWorkbook } from '../lib/excelExport'

describe('Excel & CSV Export Utilities', () => {
  let capturedBlobs = []
  let capturedDownloads = []

  beforeEach(() => {
    capturedBlobs = []
    capturedDownloads = []

    vi.spyOn(URL, 'createObjectURL').mockImplementation((blob) => {
      capturedBlobs.push(blob)
      return 'blob:mock-url'
    })
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})

    const origCreateElement = document.createElement.bind(document)
    vi.spyOn(document, 'createElement').mockImplementation((tagName) => {
      const el = origCreateElement(tagName)
      if (tagName.toLowerCase() === 'a') {
        vi.spyOn(el, 'click').mockImplementation(() => {
          capturedDownloads.push(el.download)
        })
      }
      return el
    })
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('exports assignments as a genuine parseable .xlsx workbook with ABES styling, frozen header, filters, and exact rows', async () => {
    await exportAssignmentsWorkbook({
      filterLabel: 'CSE-XX',
      rows: [
        {
          assignmentTitle: 'Inheritance Lab',
          section: 'CSE-XX',
          subjectCode: '25CS301',
          subjectName: 'OOP Paradigm',
          rollNumber: '2025CSE001',
          studentName: 'Demo Student',
          status: 'evaluated',
          submittedAt: '2026-12-14T10:00:00.000Z',
          isLate: true,
          obtainedMarks: 18,
          maxMarks: 20,
          grade: 'A',
          evaluationPublished: true,
          feedback: '=SUM(A1:A2) Good structure',
        },
      ],
    })

    expect(capturedDownloads).toHaveLength(1)
    expect(capturedDownloads[0]).toMatch(/^ABES_Assignments_CSE-XX_\d{4}-\d{2}-\d{2}\.xlsx$/)

    expect(capturedBlobs).toHaveLength(1)
    const blob = capturedBlobs[0]
    expect(blob.type).toBe('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')

    const arrayBuffer = await blob.arrayBuffer()
    const bytes = new Uint8Array(arrayBuffer)
    // Genuine XLSX is a ZIP archive starting with PK\x03\x04
    expect(bytes[0]).toBe(0x50)
    expect(bytes[1]).toBe(0x4b)

    const parsedWorkbook = new ExcelJS.Workbook()
    await parsedWorkbook.xlsx.load(arrayBuffer)

    const sheet = parsedWorkbook.getWorksheet('Assignment Submissions')
    expect(sheet).toBeDefined()
    expect(sheet.views[0]).toMatchObject({ state: 'frozen', ySplit: 1 })
    expect(sheet.autoFilter).toBeTruthy()

    const headers = sheet.getRow(1).values.slice(1)
    expect(headers).toEqual([
      'Assignment Title',
      'Section',
      'Subject Code',
      'Subject Name',
      'Roll Number',
      'Student Name',
      'Submission Status',
      'Submitted At',
      'Late Submission',
      'Obtained Marks',
      'Max Marks',
      'Grade',
      'Evaluation Published',
      'Teacher Feedback',
    ])

    expect(sheet.rowCount).toBe(2)
    const dataRow = sheet.getRow(2).values.slice(1)
    expect(dataRow[0]).toBe('Inheritance Lab')
    expect(dataRow[1]).toBe('CSE-XX')
    expect(dataRow[2]).toBe('25CS301')
    expect(dataRow[3]).toBe('OOP Paradigm')
    expect(dataRow[4]).toBe('2025CSE001')
    expect(dataRow[5]).toBe('Demo Student')
    expect(dataRow[6]).toBe('evaluated')
    expect(dataRow[8]).toBe('Yes')
    expect(dataRow[9]).toBe(18)
    expect(dataRow[10]).toBe(20)
    expect(dataRow[11]).toBe('A')
    expect(dataRow[12]).toBe('Published')
    // Formula injection trigger neutralized
    expect(dataRow[13]).toBe("'=SUM(A1:A2) Good structure")
  })

  it('exports attendance as a genuine parseable .xlsx workbook with Summary and Session Records sheets', async () => {
    await exportAttendanceWorkbook({
      activeClassKey: 'CSE-XX::25CS301',
      assignments: [
        {
          section: 'CSE-XX',
          subjectCode: '25CS301',
          subjectName: 'OOP Paradigm',
          type: 'Theory',
        },
      ],
      rosters: {
        'CSE-XX::25CS301': [
          {
            rollNumber: '2025CSE001',
            fullName: '=Demo Student',
            attendance: { present: 8, absent: 2, exempt: 1, total: 10 },
          },
        ],
      },
      lockedAttendanceSessions: {
        '2026-12-15::P1::25CS301::CSE-XX': {
          date: '2026-12-15',
          timeSlot: 'P1',
          section: 'CSE-XX',
          subjectCode: '25CS301',
          records: { '2025CSE001': 'P' },
        },
      },
    })

    expect(capturedDownloads).toHaveLength(1)
    expect(capturedDownloads[0]).toMatch(/^ABES_Attendance_CSE-XX_25CS301_\d{4}-\d{2}-\d{2}\.xlsx$/)
    expect(capturedBlobs).toHaveLength(1)
    const blob = capturedBlobs[0]
    expect(blob.type).toBe('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')

    const arrayBuffer = await blob.arrayBuffer()
    const bytes = new Uint8Array(arrayBuffer)
    expect(bytes[0]).toBe(0x50)
    expect(bytes[1]).toBe(0x4b)

    const parsedWorkbook = new ExcelJS.Workbook()
    await parsedWorkbook.xlsx.load(arrayBuffer)

    const summarySheet = parsedWorkbook.getWorksheet('Attendance Summary')
    expect(summarySheet).toBeDefined()
    expect(summarySheet.views[0]).toMatchObject({ state: 'frozen', ySplit: 1 })
    expect(summarySheet.autoFilter).toBeTruthy()
    expect(summarySheet.getRow(2).values.slice(1)[0]).toBe('2025CSE001')
    expect(summarySheet.getRow(2).values.slice(1)[1]).toBe("'=Demo Student")
    expect(summarySheet.getRow(2).values.slice(1)[10]).toBe('80%')

    const sessionSheet = parsedWorkbook.getWorksheet('Session Records')
    expect(sessionSheet).toBeDefined()
    expect(sessionSheet.views[0]).toMatchObject({ state: 'frozen', ySplit: 1 })
    expect(sessionSheet.autoFilter).toBeTruthy()
    expect(sessionSheet.getRow(2).values.slice(1)).toEqual([
      '2026-12-15',
      'P1',
      'CSE-XX',
      '25CS301',
      '2025CSE001',
      'P',
    ])
  })
})
