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
        course: 'B.Tech',
        branch: 'Computer Science & Engineering',
        currentSem: liveProfile.semester,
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
      }
    : dash.profile

  const mappedCalendar = liveEvents
    ? {
        programLabel: dash.meta?.semester || 'B.Tech',
        title: dash.meta?.session || 'Academic Calendar',
        effectiveFrom: dash.meta?.timetableEffectiveFrom || '2026-08-01',
        events: liveEvents.map((ev) => ({
          id: ev.id,
          title: ev.title,
          category: ev.category || 'Academic',
          dateLabel: ev.eventDate ? new Date(ev.eventDate).toLocaleDateString('en-IN') : '',
          description: ev.description,
          location: ev.location,
        })),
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
