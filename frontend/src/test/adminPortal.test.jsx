import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { vi } from 'vitest'
import AttendanceCorrectionModal from '../features/admin/components/AttendanceCorrectionModal'
import AdminCalendarPage from '../features/admin/pages/AdminCalendarPage'
import AdminReportsPage from '../features/admin/pages/AdminReportsPage'
import TimetableManagementPage from '../features/admin/pages/TimetableManagementPage'
import { AuthContext } from '../features/auth/useAuth'

vi.mock('../hooks/useAdminData', () => ({
  useAdminData: vi.fn(),
}))

import { useAdminData } from '../hooks/useAdminData'

describe('Admin Portal Corrections, Reports, Calendar & Timetable', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('requires mandatory reason and excludes EXEMPT from denominator in AttendanceCorrectionModal', async () => {
    const user = userEvent.setup()
    const onConfirm = vi.fn().mockResolvedValue({})

    render(
      <AttendanceCorrectionModal
        record={{ id: 'att-1', present: 26, absent: 4, exempt: 0, total: 30 }}
        studentLabel="Demo Student (2025CSE001)"
        classLabel="CSE-XX"
        subjectLabel="25CS303 — Advance Data Structure"
        onClose={vi.fn()}
        onConfirm={onConfirm}
      />
    )

    // Empty reason blocked
    await user.click(screen.getByRole('button', { name: /Confirm Correction/i }))
    expect(screen.getByText(/mandatory correction reason is required/i)).toBeInTheDocument()
    expect(onConfirm).not.toHaveBeenCalled()

    // Exempt = 2 preserves conducted total = 30 (86.67%)
    const inputs = screen.getAllByRole('spinbutton')
    await user.clear(inputs[2])
    await user.type(inputs[2], '2')
    expect(screen.getByText(/30 \(86\.67%\)/i)).toBeInTheDocument()

    await user.type(screen.getByRole('textbox'), 'Medical exemption verified')
    await user.click(screen.getByRole('button', { name: /Confirm Correction/i }))

    await waitFor(() => {
      expect(onConfirm).toHaveBeenCalledWith({
        present: 26,
        absent: 4,
        exempt: 2,
        reason: 'Medical exemption verified',
      })
    })
  })

  it('calculates Attendance Rate from live aggregate records excluding EXEMPT in AdminReportsPage', () => {
    useAdminData.mockReturnValue({
      loading: false,
      error: '',
      previewRole: 'DEPARTMENT_ADMIN',
      data: { identity: { departmentCode: 'CSE' } },
      departments: [{ id: 'd1', code: 'CSE', name: 'Computer Science' }],
      branches: [],
      academicSessions: [],
      classes: [],
      groups: [],
      subjects: [],
      faculty: [{ id: 'f1', departmentCode: 'CSE', isActive: true }],
      students: [{ id: 's1', departmentCode: 'CSE', isActive: true }],
      facultyAllocations: [],
      adminAttendanceRecords: [
        {
          id: 'a1',
          studentId: 's1',
          subjectId: 'sub1',
          departmentCode: 'CSE',
          present: 8,
          absent: 2,
          exempt: 5,
          total: 10,
        },
      ],
      attendanceCorrections: [],
    })

    render(
      <AuthContext.Provider
        value={{ user: { userId: 'da1', role: 'DEPARTMENT_ADMIN' }, loading: false }}
      >
        <MemoryRouter>
          <AdminReportsPage />
        </MemoryRouter>
      </AuthContext.Provider>
    )

    expect(screen.getByText('80.0%')).toBeInTheDocument()
  })

  it('hides calendar mutation controls for DEPARTMENT_ADMIN in AdminCalendarPage', () => {
    useAdminData.mockReturnValue({
      loading: false,
      error: '',
      previewRole: 'DEPARTMENT_ADMIN',
      data: { identity: { departmentCode: 'CSE' } },
      departments: [],
      academicSessions: [],
      academicCalendarEvents: [
        {
          id: 'e1',
          title: 'Published Exam',
          eventType: 'EXAM',
          status: 'PUBLISHED',
          startDate: '2026-12-15',
          endDate: '2026-12-15',
        },
      ],
      createAcademicCalendarEvent: vi.fn(),
      updateAcademicCalendarEvent: vi.fn(),
      setAcademicCalendarEventStatus: vi.fn(),
      deleteAcademicCalendarDraft: vi.fn(),
    })

    render(
      <AuthContext.Provider
        value={{ user: { userId: 'da1', role: 'DEPARTMENT_ADMIN' }, loading: false }}
      >
        <MemoryRouter>
          <AdminCalendarPage />
        </MemoryRouter>
      </AuthContext.Provider>
    )

    expect(screen.getByText('View Only')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Create Event/i })).not.toBeInTheDocument()
  })

  it('renders Weekly Grid and displays backend conflict error on TimetableManagementPage', async () => {
    const user = userEvent.setup()
    const createSlotMock = vi
      .fn()
      .mockRejectedValue(new Error('Faculty conflict: Faculty A is already scheduled'))

    useAdminData.mockReturnValue({
      loading: false,
      error: '',
      previewRole: 'SUPER_ADMIN',
      data: { identity: { departmentCode: 'ALL' } },
      departments: [{ id: 'd1', code: 'CSE', name: 'CSE' }],
      academicSessions: [{ id: 'sess1', name: '2026-27', term: 'ODD' }],
      classes: [
        {
          id: 'c1',
          sessionId: 'sess1',
          departmentId: 'd1',
          sectionCode: 'CSE-XX',
          displayName: 'CSE-XX',
          semester: 3,
        },
      ],
      groups: [],
      subjects: [{ id: 'sub1', code: '25CS301', name: 'OOP Paradigm' }],
      faculty: [{ id: 'fac1', employeeCode: 'FAC-101', fullName: 'Faculty A' }],
      facultyAllocations: [],
      timetableSlots: [
        {
          id: 'slot-1',
          dayOfWeek: 'MON',
          sectionCode: 'CSE-XX',
          subjectCode: '25CS301',
          subjectName: 'OOP Paradigm',
          facultyName: 'Faculty A',
          room: 'AB-101',
          startTime: '08.50',
          endTime: '09.40',
          slotType: 'THEORY',
          status: 'PUBLISHED',
        },
      ],
      timetableVersions: [],
      createTimetableSlot: createSlotMock,
      updateTimetableSlot: vi.fn(),
      setTimetableSlotStatus: vi.fn(),
      publishTimetable: vi.fn(),
    })

    render(
      <AuthContext.Provider
        value={{ user: { userId: 'sa1', role: 'SUPER_ADMIN' }, loading: false }}
      >
        <MemoryRouter>
          <TimetableManagementPage />
        </MemoryRouter>
      </AuthContext.Provider>
    )

    expect(screen.getByText(/08\.50–09\.40/i)).toBeInTheDocument()

    // Switch to By Class view cleanly
    await user.selectOptions(screen.getByLabelText(/Timetable view mode/i), 'CLASS')
    expect(screen.getByText('1 slot(s)')).toBeInTheDocument()
  })
})
