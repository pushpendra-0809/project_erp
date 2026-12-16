import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { vi } from 'vitest'
import StudentAssignmentsPage from '../features/student/pages/StudentAssignmentsPage'
import { getStudentDashboardData } from '../services/studentService'

vi.mock('../services/apiClient', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  },
}))

vi.mock('../hooks/useAssignments', () => ({
  useStudentAssignments: vi.fn(),
}))

vi.mock('../hooks/useStudentData', () => ({
  useStudentData: vi.fn(),
}))

import apiClient from '../services/apiClient'
import { useStudentAssignments } from '../hooks/useAssignments'
import { useStudentData } from '../hooks/useStudentData'

describe('Student Portal Business Logic & Assignments', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('maps live student dashboard attendance excluding EXEMPT from denominator and propagates errors without mock fallback', async () => {
    apiClient.get.mockImplementation((url) => {
      if (url === '/student/dashboard') {
        return Promise.resolve({
          data: {
            student: { rollNumber: '2025CSE001', fullName: 'Demo Student', section: 'CSE-XX' },
            attendance: {
              headlinePercentage: 80,
              calculatedSummary: { totalLectures: 10, present: 8, absent: 2, percentage: 80 },
              subjects: [
                {
                  code: '25CS301',
                  name: 'OOP',
                  total: 10,
                  present: 8,
                  absent: 2,
                  exempt: 3,
                  percentage: 80,
                },
              ],
            },
            timetable: { scheduleByDay: {} },
          },
        })
      }
      if (url === '/student/profile') {
        return Promise.resolve({
          data: { rollNumber: '2025CSE001', fullName: 'Demo Student', section: 'CSE-XX' },
        })
      }
      if (url === '/student/calendar') {
        return Promise.resolve({ data: { events: [] } })
      }
      return Promise.reject(new Error('Unexpected URL'))
    })

    const result = await getStudentDashboardData()
    expect(result.isDemoData).toBeFalsy()
    expect(result.attendance.headlinePercentage).toBe(80)
    expect(result.attendance.calculatedSummary.totalLectures).toBe(10)
    expect(result.attendance.subjects[0].exempt).toBe(3)

    apiClient.get.mockRejectedValueOnce(new Error('Network down'))
    await expect(getStudentDashboardData()).rejects.toThrow('Network down')
  })

  it('hides unpublished evaluations, shows published marks/feedback, and supports PDF upload', async () => {
    const user = userEvent.setup()
    const submitAssignmentMock = vi.fn().mockResolvedValue({
      attemptCount: 1,
      isLate: false,
      file: { fileName: 'solution.pdf' },
    })

    useStudentData.mockReturnValue({
      loading: false,
      error: '',
      data: {
        isDemoData: false,
        profile: { fullName: 'Demo Student', section: 'CSE-XX' },
        timetable: { scheduleByDay: { Monday: [{ code: '25CS301' }, { code: '25CS302' }] } },
      },
    })

    useStudentAssignments.mockReturnValue({
      loading: false,
      error: '',
      refresh: vi.fn(),
      submitAssignment: submitAssignmentMock,
      downloadFile: vi.fn(),
      assignments: [
        {
          id: 'asgn-pending',
          title: 'Lab 1 Pending',
          subjectCode: '25CS301',
          subjectName: 'OOP Paradigm',
          facultyName: 'Faculty A',
          deadline: '2026-12-30T18:00:00.000Z',
          maxMarks: 20,
          allowResubmission: true,
          allowLateSubmission: true,
          evaluationsLocked: false,
          mySubmission: null,
        },
        {
          id: 'asgn-unpublished',
          title: 'Lab 2 Draft Grade',
          subjectCode: '25CS301',
          subjectName: 'OOP Paradigm',
          facultyName: 'Faculty A',
          deadline: '2026-12-30T18:00:00.000Z',
          maxMarks: 20,
          allowResubmission: true,
          allowLateSubmission: true,
          evaluationsLocked: false,
          mySubmission: {
            id: 'sub-2',
            status: 'submitted',
            submittedAt: '2026-12-14T10:00:00.000Z',
            isLate: true,
            attemptCount: 1,
            file: { fileId: 'f2', fileName: 'draft.pdf', sizeBytes: 1024 },
            evaluation: {
              obtainedMarks: 19,
              maxMarks: 20,
              grade: 'A+',
              feedback: 'Secret draft feedback',
              evaluationPublished: false,
            },
          },
        },
        {
          id: 'asgn-published',
          title: 'Lab 3 Published Grade',
          subjectCode: '25CS302',
          subjectName: 'Operating System',
          facultyName: 'Faculty A',
          deadline: '2026-12-30T18:00:00.000Z',
          maxMarks: 20,
          allowResubmission: false,
          allowLateSubmission: false,
          evaluationsLocked: true,
          mySubmission: {
            id: 'sub-3',
            status: 'evaluated',
            submittedAt: '2026-12-14T10:00:00.000Z',
            isLate: false,
            attemptCount: 1,
            file: { fileId: 'f3', fileName: 'final.pdf', sizeBytes: 1024 },
            evaluation: {
              obtainedMarks: 17,
              maxMarks: 20,
              grade: 'A',
              feedback: 'Well structured report',
              evaluationPublished: true,
            },
          },
        },
      ],
    })

    render(
      <MemoryRouter>
        <StudentAssignmentsPage />
      </MemoryRouter>
    )

    // Unpublished evaluation must stay hidden
    expect(screen.queryByText('Secret draft feedback')).not.toBeInTheDocument()
    expect(screen.queryByText('19 / 20')).not.toBeInTheDocument()
    expect(screen.getByText('Late Submission')).toBeInTheDocument()

    // Published evaluation is visible
    expect(screen.getByText('17 / 20')).toBeInTheDocument()
    expect(screen.getByText(/\(Grade: A\)/i)).toBeInTheDocument()
    expect(screen.getByText(/Well structured report/i)).toBeInTheDocument()

    // Upload valid PDF on pending assignment
    const file = new File(['%PDF-1.4\n%%EOF'], 'solution.pdf', { type: 'application/pdf' })
    const fileInputs = document.querySelectorAll('input[type="file"]')
    await user.upload(fileInputs[0], file)

    await waitFor(() => {
      expect(submitAssignmentMock).toHaveBeenCalledWith(
        expect.objectContaining({
          assignmentId: 'asgn-pending',
          validatedFile: expect.objectContaining({ sanitizedName: 'solution.pdf' }),
        })
      )
    })
  })
})
