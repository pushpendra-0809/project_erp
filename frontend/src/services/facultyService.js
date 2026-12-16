import apiClient from './apiClient'

const MOCK_STORE_PATH = '/src/data/mock/facultyMockStore.js'
const USE_LOCAL_MOCK = import.meta.env.DEV && import.meta.env.VITE_USE_LOCAL_STUDENT_DATA === 'true'

async function loadMockStore() {
  if (!USE_LOCAL_MOCK) return null
  return import(/* @vite-ignore */ MOCK_STORE_PATH)
}

function normalizeCalendarCategory(category) {
  const value = String(category || '').trim()
  if (!value) return 'Academic'
  const upper = value.toUpperCase()
  const map = {
    EXAM: 'Exam',
    PRACTICAL: 'Practical',
    LAB: 'Lab',
    ASSESSMENT: 'Assessment',
    EVALUATION: 'Evaluation',
    ACADEMIC: 'Academic',
    HOLIDAY: 'Holiday',
  }
  return map[upper] || value.charAt(0).toUpperCase() + value.slice(1).toLowerCase()
}

function formatCalendarDate(value) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return String(value)
  return date.toLocaleDateString('en-IN')
}

function extractApiError(err, fallback) {
  if (!err?.response) {
    return err?.message || 'Network error. Please check your connection and try again.'
  }
  const status = err.response.status
  const msg = err.response.data?.message
  const detail = Array.isArray(msg) ? msg.join(', ') : typeof msg === 'string' ? msg.trim() : ''
  if (status === 401) return detail || 'Your session has expired. Please sign in again.'
  if (status === 403) return detail || 'You are not authorized to perform this action.'
  if (status === 409) return detail || 'This attendance session has already been recorded.'
  return detail || err?.message || fallback
}

/**
 * Faculty service abstraction:
 * - In local demo mode (`DEV` + `VITE_USE_LOCAL_STUDENT_DATA=true`), uses the isolated
 *   synthetic mock store so synthetic data is never bundled into production `dist/`.
 * - Otherwise delegates to the live NestJS Faculty API via `apiClient`.
 */
export async function getFacultyDashboardData() {
  if (USE_LOCAL_MOCK) {
    const mockStore = await loadMockStore()
    if (mockStore?.getMockFacultyDashboard) {
      return mockStore.getMockFacultyDashboard()
    }
  }

  try {
    const [meRes, timetableRes, calendarRes, sessionsRes] = await Promise.all([
      apiClient.get('/faculty/me'),
      apiClient.get('/faculty/timetable'),
      apiClient.get('/faculty/calendar'),
      apiClient.get('/faculty/attendance/sessions'),
    ])

    const me = meRes.data || {}
    const assignments = (me.assignments || []).map((a) => ({
      ...a,
      group: a.group ?? 'All',
      type: a.type ?? null,
    }))

    const studentLists = await Promise.all(
      assignments.map((a) =>
        apiClient
          .get('/faculty/students', {
            params: { section: a.section, subjectCode: a.subjectCode },
          })
          .then((res) => [`${a.section}::${a.subjectCode}`, res.data?.students || []])
      )
    )

    const rawEvents = calendarRes.data?.events || []
    const mappedEvents = rawEvents.map((ev) => {
      const formattedDate = formatCalendarDate(ev.eventDate || ev.date)
      return {
        id: ev.id,
        title: ev.title,
        category: normalizeCalendarCategory(ev.category),
        date: formattedDate,
        dateLabel: ev.dateLabel || formattedDate,
        description: ev.description || '',
      }
    })

    const lockedAttendanceSessions = {}
    for (const s of sessionsRes.data?.sessions || []) {
      const sessionKey = `${s.section}::${s.subjectCode}::${s.date}::${s.timeSlot || 'default'}`
      const records = {}
      for (const r of s.records || []) {
        records[r.studentRollNumber] =
          r.status === 'PRESENT' ? 'P' : r.status === 'EXEMPT' ? 'E' : 'A'
      }
      lockedAttendanceSessions[sessionKey] = {
        sessionId: s.sessionId,
        section: s.section,
        subjectCode: s.subjectCode,
        subjectName: s.subjectName,
        date: s.date,
        timeSlot: s.timeSlot,
        immutable: Boolean(s.immutable ?? true),
        savedAt: s.createdAt,
        records,
      }
    }

    return {
      isDemoData: false,
      profile: {
        employeeCode: me.employeeCode,
        fullName: me.fullName,
        initials: (me.fullName || 'F')
          .split(' ')
          .map((p) => p[0])
          .join('')
          .slice(0, 2)
          .toUpperCase(),
        department: me.department,
        email: me.email,
        designation: me.designation ?? null,
        joiningDate: me.joiningDate ?? null,
        officeRoom: me.officeRoom ?? null,
        phone: me.phone ?? null,
        qualification: me.qualification ?? null,
        experience: me.experience ?? null,
      },
      assignments,
      timetable: timetableRes.data || { scheduleByDay: {} },
      rosters: Object.fromEntries(studentLists),
      lockedAttendanceSessions,
      calendar: {
        programLabel: `${me.department || 'Academic'} • Session 2026–27`,
        title: 'Academic Calendar',
        effectiveFrom: '2026–27',
        attendanceRule: null,
        tentativeNote: 'Schedule is subject to institutional updates.',
        events: mappedEvents,
        holidays: [],
      },
    }
  } catch (err) {
    throw new Error(extractApiError(err, 'Unable to load faculty portal data.'), { cause: err })
  }
}

export async function updateFacultyAttendance(payload) {
  if (USE_LOCAL_MOCK) {
    const mockStore = await loadMockStore()
    if (mockStore?.updateMockAttendanceRecord) {
      return mockStore.updateMockAttendanceRecord(payload)
    }
  }

  const response = await apiClient.patch('/faculty/attendance', {
    studentRollNumber: payload.studentRollNumber,
    subjectCode: payload.subjectCode,
    total: payload.total,
    present: payload.present,
    absent: payload.absent,
  })
  return response.data
}

export async function saveFacultySessionAttendance(payload) {
  if (USE_LOCAL_MOCK) {
    const mockStore = await loadMockStore()
    if (mockStore?.saveMockSessionAttendance) {
      return mockStore.saveMockSessionAttendance(payload)
    }
  }

  const mappedRecords = (payload.records || []).map((rec) => ({
    studentRollNumber: rec.studentRollNumber || rec.rollNumber,
    status:
      rec.status === 'P' || rec.status === 'PRESENT'
        ? 'PRESENT'
        : rec.status === 'E' || rec.status === 'EXEMPT'
          ? 'EXEMPT'
          : 'ABSENT',
  }))

  try {
    const response = await apiClient.post('/faculty/attendance/session', {
      section: payload.section,
      subjectCode: payload.subjectCode,
      date: payload.date,
      timeSlot: payload.timeSlot,
      records: mappedRecords,
    })
    return response.data
  } catch (err) {
    throw new Error(extractApiError(err, 'Unable to save attendance session.'), { cause: err })
  }
}

export async function updateFacultyMarks(payload) {
  if (USE_LOCAL_MOCK) {
    const mockStore = await loadMockStore()
    if (mockStore?.updateMockMarksRecord) {
      return mockStore.updateMockMarksRecord(payload)
    }
  }

  const response = await apiClient.patch('/faculty/marks', {
    studentRollNumber: payload.studentRollNumber,
    subjectCode: payload.subjectCode,
    semester: payload.semester,
    obtained: payload.obtained,
    max: payload.max,
  })
  return response.data
}
