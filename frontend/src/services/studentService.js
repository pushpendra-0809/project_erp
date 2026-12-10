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
      // Missing local dataset falls back cleanly to synthetic sample data.
    }
  }

  try {
    const response = await apiClient.get('/student/dashboard')
    if (response?.data) {
      return response.data
    }
  } catch {
    // When backend is offline or session is unauthenticated during UI dev,
    // fall back cleanly to synthetic sample data.
  }

  return sampleStudentData
}

export async function getStudentProfile() {
  const response = await apiClient.get('/student/profile')
  return response.data
}

export async function getStudentCalendar() {
  const response = await apiClient.get('/student/calendar')
  return response.data?.events ?? []
}
