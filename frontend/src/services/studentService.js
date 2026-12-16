import sampleStudentData from '../data/sampleStudentData'
// apiClient is imported here so the service layer can switch to backend endpoints when ready.
import apiClient from './apiClient'

const LOCAL_DATA_MODULE_PATH = '/src/data/local/studentData.local.js'

/**
 * Loads student dashboard data safely:
 * - In local development (`import.meta.env.DEV`), if `VITE_USE_LOCAL_STUDENT_DATA=true`,
 *   attempts to load the gitignored local dataset via a runtime-only `@vite-ignore` import.
 * - In production builds, the local dataset is never part of the Rollup dependency graph;
 *   it uses the API client (when configured) or falls back to sanitized sample data.
 */
function normalizeCalendarCategory(category) {
  const raw = String(category || 'Academic').trim()
  const upper = raw.toUpperCase()
  if (upper === 'EXAM' || upper === 'EXAMINATION') return 'Exam'
  if (upper === 'PRACTICAL') return 'Practical'
  if (upper === 'ASSESSMENT') return 'Assessment'
  if (upper === 'EVALUATION') return 'Evaluation'
  if (upper === 'ACADEMIC' || upper === 'ACADEMIC_EVENT') return 'Academic'
  return raw.charAt(0).toUpperCase() + raw.slice(1).toLowerCase()
}

export async function getStudentDashboardData() {
  if (import.meta.env.DEV && import.meta.env.VITE_USE_LOCAL_STUDENT_DATA === 'true') {
    try {
      const localModule = await import(/* @vite-ignore */ LOCAL_DATA_MODULE_PATH)
      if (localModule?.default) {
        return localModule.default
      }
    } catch {
      // Missing local dataset falls back cleanly to synthetic sample data in offline DEV mode.
    }
    return sampleStudentData
  }

  const [dashRes, profileRes, calendarRes] = await Promise.all([
    apiClient.get('/student/dashboard'),
    apiClient.get('/student/profile').catch(() => null),
    apiClient.get('/student/calendar').catch(() => null),
  ])

  const dash = dashRes.data
  const liveProfile = profileRes?.data
  const liveEvents = calendarRes?.data?.events

  const mappedProfile = liveProfile
    ? {
        name: liveProfile.fullName,
        initials: (liveProfile.fullName || 'S')
          .split(' ')
          .map((p) => p[0])
          .join('')
          .slice(0, 2)
          .toUpperCase(),
        admissionStatus: 'Active',
        currentSem: liveProfile.semester,
        rollNo: liveProfile.rollNumber,
        admissionNo: liveProfile.rollNumber,
        studentRegNo: liveProfile.rollNumber,
        email: liveProfile.email,
        officialEmail: liveProfile.email,
        section: liveProfile.section,
        labGroup: liveProfile.labGroup,
        electiveCode: liveProfile.electiveCode,
        classroom: liveProfile.classroom,
        session: liveProfile.session,
        timetableEffectiveFrom: liveProfile.timetableEffectiveFrom,
        memberSince: liveProfile.memberSince,
      }
    : dash.profile

  const mappedCalendar = liveEvents
    ? {
        programLabel: dash.meta?.semester || 'Academic Session',
        title: dash.meta?.session || 'Academic Calendar',
        effectiveFrom: dash.meta?.timetableEffectiveFrom || '—',
        attendanceRule: null,
        holidays: [],
        events: liveEvents.map((ev) => {
          const formattedDate = ev.eventDate
            ? new Date(ev.eventDate).toLocaleDateString('en-IN')
            : ''
          return {
            id: ev.id,
            title: ev.title,
            category: normalizeCalendarCategory(ev.category),
            date: formattedDate,
            dateLabel: formattedDate,
            description: ev.description,
            location: ev.location,
          }
        }),
      }
    : dash.calendar

  return {
    ...dash,
    profile: mappedProfile,
    calendar: mappedCalendar,
  }
}

export async function getStudentProfile() {
  const response = await apiClient.get('/student/profile')
  return response.data
}

export async function getStudentCalendar() {
  const response = await apiClient.get('/student/calendar')
  return response.data?.events ?? []
}
