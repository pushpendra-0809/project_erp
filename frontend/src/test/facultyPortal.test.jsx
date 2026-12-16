import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { vi } from 'vitest'
import FacultyAttendancePage from '../features/faculty/pages/FacultyAttendancePage'
import FacultyAssignmentsPage from '../features/faculty/pages/FacultyAssignmentsPage'
import { saveFacultySessionAttendance } from '../services/facultyService'

vi.mock('../services/apiClient', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  },
}))

vi.mock('../hooks/useFacultyData', () => ({
  useFacultyData: vi.fn(),
}))

vi.mock('../hooks/useAssignments', () => ({
  useFacultyAssignments: vi.fn(),
}))

import apiClient from '../services/apiClient'
import { useFacultyData } from '../hooks/useFacultyData'
import { useFacultyAssignments } from '../hooks/useAssignments'

describe('Faculty Portal Attendance & Assignments', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('maps P, A, and E to PRESENT, ABSENT, and EXEMPT in saveFacultySessionAttendance', async () => {
    apiClient.post.mockResolvedValue({ data: { sessionId: 'sess-1', updatedCount: 3 } })

    await saveFacultySessionAttendance({
      section: 'CSE-XX',
      subjectCode: '25CS301',
      date: '2026-12-15',
      timeSlot: 'P1 • 08.50-09.40',
      records: [
        { rollNumber: '2025CSE001', status: 'P' },
        { rollNumber: '2025CSE002', status: 'A' },
        { rollNumber: '2025CSE003', status: 'E' },
      ],
    })

    expect(apiClient.post).toHaveBeenCalledWith('/faculty/attendance/session', {
      section: 'CSE-XX',
      subjectCode: '25CS301',
      date: '2026-12-15',
      timeSlot: 'P1 • 08.50-09.40',
      records: [
        { studentRollNumber: '2025CSE001', status: 'PRESENT' },
        { studentRollNumber: '2025CSE002', status: 'ABSENT' },
        { studentRollNumber: '2025CSE003', status: 'EXEMPT' },
      ],
    })
  })

  it('handles P/A/E controls, Mark All P, Reset All A, session save, and locked state in FacultyAttendancePage', async () => {
    const user = userEvent.setup()
    const saveMock = vi.fn().mockResolvedValue({ sessionId: 'sess-1' })
    const today = new Date().toISOString().slice(0, 10)

    useFacultyData.mockReturnValue({
      loading: false,
      error: '',
      refresh: vi.fn(),
      saveSessionAttendance: saveMock,
      data: {
        isDemoData: false,
        assignments: [
          { id: 'a1', section: 'CSE-XX', subjectCode: '25CS301', subjectName: 'OOP Paradigm' },
        ],
        rosters: {
          'CSE-XX::25CS301': [
            {
              rollNumber: '2025CSE001',
              fullName: 'Demo Student',
              attendance: { present: 20, total: 25 },
            },
          ],
        },
        lockedAttendanceSessions: {
          [`CSE-XX::25CS301::${today}::P8 • 3.40-4.30`]: {
            sessionId: 'sess-locked',
            immutable: true,
            records: { '2025CSE001': 'P' },
          },
        },
      },
    })

    render(
      <MemoryRouter>
        <FacultyAttendancePage />
      </MemoryRouter>
    )

    await user.selectOptions(screen.getByLabelText(/Select assigned class/i), 'CSE-XX::25CS301')
    await user.selectOptions(screen.getByLabelText(/Select time slot/i), 'P1 • 08.50-09.40')

    // Default A
    expect(
      screen.getByText((_, el) => el?.tagName === 'SPAN' && el.textContent === 'Absent: 1')
    ).toBeInTheDocument()

    // Mark All P
    await user.click(screen.getByRole('button', { name: /Mark All P/i }))
    expect(
      screen.getByText((_, el) => el?.tagName === 'SPAN' && el.textContent === 'Present: 1')
    ).toBeInTheDocument()

    // Mark E (Exemption stays neutral)
    await user.click(screen.getByRole('button', { name: 'E' }))
    expect(
      screen.getByText((_, el) => el?.tagName === 'SPAN' && el.textContent === 'Exemption: 1')
    ).toBeInTheDocument()

    // Save attendance
    await user.click(screen.getByRole('button', { name: /Save Attendance/i }))
    await waitFor(() => {
      expect(saveMock).toHaveBeenCalledWith(
        expect.objectContaining({
          section: 'CSE-XX',
          subjectCode: '25CS301',
          timeSlot: 'P1 • 08.50-09.40',
          records: [{ rollNumber: '2025CSE001', status: 'E' }],
        })
      )
    })

    // Locked session disables save & restores P
    await user.selectOptions(screen.getByLabelText(/Select time slot/i), 'P8 • 3.40-4.30')
    expect(screen.getByText(/Attendance Saved & Locked/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'P' })).toBeDisabled()
    expect(
      screen.getByText((_, el) => el?.tagName === 'SPAN' && el.textContent === 'Present: 1')
    ).toBeInTheDocument()
  })

  it('supports evaluation saving and publishing in FacultyAssignmentsPage', async () => {
    const user = userEvent.setup()
    const evaluateMock = vi.fn().mockResolvedValue({})
    const publishMock = vi.fn().mockResolvedValue({})

    useFacultyAssignments.mockReturnValue({
      loading: false,
      error: '',
      createAssignment: vi.fn(),
      updateAssignment: vi.fn(),
      deleteAssignment: vi.fn(),
      evaluateSubmission: evaluateMock,
      togglePublishEvaluations: publishMock,
      downloadFile: vi.fn(),
      data: {
        isDemoData: false,
        profile: { fullName: 'Faculty A' },
        facultyAssignments: [
          { id: 'fa1', section: 'CSE-XX', subjectCode: '25CS301', subjectName: 'OOP Paradigm' },
        ],
        rosters: {
          'CSE-XX::25CS301': [{ rollNumber: '2025CSE001', fullName: 'Demo Student' }],
        },
        assignments: [
          {
            id: 'asgn-1',
            title: 'Lab 1',
            description: 'Test',
            section: 'CSE-XX',
            subjectCode: '25CS301',
            subjectName: 'OOP Paradigm',
            deadline: '2026-12-30T18:00:00.000Z',
            maxMarks: 20,
            status: 'published',
            evaluationsLocked: false,
          },
        ],
        submissions: [
          {
            id: 'sub-1',
            assignmentId: 'asgn-1',
            studentRollNumber: '2025CSE001',
            studentName: 'Demo Student',
            status: 'submitted',
            submittedAt: '2026-12-14T10:00:00.000Z',
            obtainedMarks: 0,
            feedback: '',
            evaluationPublished: false,
          },
        ],
      },
    })

    render(
      <MemoryRouter>
        <FacultyAssignmentsPage />
      </MemoryRouter>
    )

    const marksInput = screen.getByLabelText(/Marks for Demo Student/i)
    await user.clear(marksInput)
    await user.type(marksInput, '18')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    await waitFor(() => {
      expect(evaluateMock).toHaveBeenCalledWith(
        expect.objectContaining({
          assignmentId: 'asgn-1',
          studentRollNumber: '2025CSE001',
          obtainedMarks: '18',
        })
      )
    })

    await user.click(screen.getByRole('button', { name: /Publish Evaluations/i }))
    await waitFor(() => {
      expect(publishMock).toHaveBeenCalledWith('asgn-1', true)
    })
  })
})
