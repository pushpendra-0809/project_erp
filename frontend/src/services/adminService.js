import apiClient from './apiClient'

const MOCK_STORE_PATH = '/src/data/mock/adminMockStore.js'
const USE_LOCAL_MOCK = import.meta.env.DEV && import.meta.env.VITE_USE_LOCAL_STUDENT_DATA === 'true'

async function loadMockStore() {
  if (!import.meta.env.DEV || import.meta.env.VITE_USE_LOCAL_STUDENT_DATA !== 'true') return null
  return import(/* @vite-ignore */ MOCK_STORE_PATH)
}

export async function getAdminDashboardData(previewRole) {
  if (USE_LOCAL_MOCK) {
    const mockStore = await loadMockStore()
    if (mockStore?.getMockAdminDashboard) {
      return mockStore.getMockAdminDashboard(previewRole)
    }
  }

  const response = await apiClient.get('/admin/dashboard')
  return response.data
}

export async function getDevAdminPreviewRole() {
  if (!USE_LOCAL_MOCK) return null
  const mockStore = await loadMockStore()
  return mockStore?.getMockAdminPreviewRole?.() || 'SUPER_ADMIN'
}

export async function setDevAdminPreviewRole(role) {
  if (!USE_LOCAL_MOCK) return null
  const mockStore = await loadMockStore()
  return mockStore?.setMockAdminPreviewRole?.(role) || 'SUPER_ADMIN'
}

export async function getDepartments() {
  if (USE_LOCAL_MOCK) {
    const mockStore = await loadMockStore()
    return mockStore.getMockDepartments()
  }
  const response = await apiClient.get('/admin/departments')
  return response.data
}

export async function getDepartmentById(id) {
  if (USE_LOCAL_MOCK) {
    const mockStore = await loadMockStore()
    return mockStore.getMockDepartmentById(id)
  }
  const response = await apiClient.get(`/admin/departments/${id}`)
  return response.data
}

export async function createDepartment(data) {
  if (USE_LOCAL_MOCK) {
    const mockStore = await loadMockStore()
    return mockStore.createMockDepartment(data)
  }
  const response = await apiClient.post('/admin/departments', data)
  return response.data
}

export async function updateDepartment(id, data) {
  if (USE_LOCAL_MOCK) {
    const mockStore = await loadMockStore()
    return mockStore.updateMockDepartment(id, data)
  }
  const response = await apiClient.patch(`/admin/departments/${id}`, data)
  return response.data
}

export async function setDepartmentStatus(id, isActive) {
  if (USE_LOCAL_MOCK) {
    const mockStore = await loadMockStore()
    return mockStore.setMockDepartmentStatus(id, isActive)
  }
  const response = await apiClient.patch(`/admin/departments/${id}/status`, { isActive })
  return response.data
}

export async function getBranches(departmentId) {
  if (USE_LOCAL_MOCK) {
    const mockStore = await loadMockStore()
    return mockStore.getMockBranches(departmentId)
  }
  const response = await apiClient.get('/admin/branches', {
    params: departmentId ? { departmentId } : undefined,
  })
  return response.data
}

export async function createBranch(data) {
  if (USE_LOCAL_MOCK) {
    const mockStore = await loadMockStore()
    return mockStore.createMockBranch(data)
  }
  const response = await apiClient.post('/admin/branches', data)
  return response.data
}

export async function updateBranch(id, data) {
  if (USE_LOCAL_MOCK) {
    const mockStore = await loadMockStore()
    return mockStore.updateMockBranch(id, data)
  }
  const response = await apiClient.patch(`/admin/branches/${id}`, data)
  return response.data
}

export async function setBranchStatus(id, isActive) {
  if (USE_LOCAL_MOCK) {
    const mockStore = await loadMockStore()
    return mockStore.setMockBranchStatus(id, isActive)
  }
  const response = await apiClient.patch(`/admin/branches/${id}/status`, { isActive })
  return response.data
}

export async function getAcademicSessions() {
  if (USE_LOCAL_MOCK) {
    const mockStore = await loadMockStore()
    return mockStore.getMockAcademicSessions()
  }
  const response = await apiClient.get('/admin/academic-sessions')
  return response.data
}

export async function createAcademicSession(data) {
  if (USE_LOCAL_MOCK) {
    const mockStore = await loadMockStore()
    return mockStore.createMockAcademicSession(data)
  }
  const response = await apiClient.post('/admin/academic-sessions', data)
  return response.data
}

export async function updateAcademicSession(id, data) {
  if (USE_LOCAL_MOCK) {
    const mockStore = await loadMockStore()
    return mockStore.updateMockAcademicSession(id, data)
  }
  const response = await apiClient.patch(`/admin/academic-sessions/${id}`, data)
  return response.data
}

export async function setAcademicSessionStatus(id, isActive) {
  if (USE_LOCAL_MOCK) {
    const mockStore = await loadMockStore()
    return mockStore.setMockAcademicSessionStatus(id, isActive)
  }
  const response = await apiClient.patch(`/admin/academic-sessions/${id}/status`, { isActive })
  return response.data
}

export async function getClasses(filters) {
  if (USE_LOCAL_MOCK) {
    const mockStore = await loadMockStore()
    return mockStore.getMockClasses(filters)
  }
  const response = await apiClient.get('/admin/classes', { params: filters })
  return response.data
}

export async function getClassById(id) {
  if (USE_LOCAL_MOCK) {
    const mockStore = await loadMockStore()
    return mockStore.getMockClassById(id)
  }
  const response = await apiClient.get(`/admin/classes/${id}`)
  return response.data
}

export async function createClass(data) {
  if (USE_LOCAL_MOCK) {
    const mockStore = await loadMockStore()
    return mockStore.createMockClass(data)
  }
  const response = await apiClient.post('/admin/classes', data)
  return response.data
}

export async function updateClass(id, data) {
  if (USE_LOCAL_MOCK) {
    const mockStore = await loadMockStore()
    return mockStore.updateMockClass(id, data)
  }
  const response = await apiClient.patch(`/admin/classes/${id}`, data)
  return response.data
}

export async function setClassStatus(id, isActive) {
  if (USE_LOCAL_MOCK) {
    const mockStore = await loadMockStore()
    return mockStore.setMockClassStatus(id, isActive)
  }
  const response = await apiClient.patch(`/admin/classes/${id}/status`, { isActive })
  return response.data
}

export async function getGroups(classId) {
  if (USE_LOCAL_MOCK) {
    const mockStore = await loadMockStore()
    return mockStore.getMockGroups(classId)
  }
  const response = await apiClient.get('/admin/groups', {
    params: classId ? { classId } : undefined,
  })
  return response.data
}

export async function createGroup(data) {
  if (USE_LOCAL_MOCK) {
    const mockStore = await loadMockStore()
    return mockStore.createMockGroup(data)
  }
  const response = await apiClient.post('/admin/groups', data)
  return response.data
}

export async function updateGroup(id, data) {
  if (USE_LOCAL_MOCK) {
    const mockStore = await loadMockStore()
    return mockStore.updateMockGroup(id, data)
  }
  const response = await apiClient.patch(`/admin/groups/${id}`, data)
  return response.data
}

export async function setGroupStatus(id, isActive) {
  if (USE_LOCAL_MOCK) {
    const mockStore = await loadMockStore()
    return mockStore.setMockGroupStatus(id, isActive)
  }
  const response = await apiClient.patch(`/admin/groups/${id}/status`, { isActive })
  return response.data
}

export async function getSubjects(filters) {
  if (USE_LOCAL_MOCK) {
    const mockStore = await loadMockStore()
    return mockStore.getMockSubjects(filters)
  }
  const response = await apiClient.get('/admin/subjects', { params: filters })
  return response.data
}

export async function getSubjectById(id) {
  if (USE_LOCAL_MOCK) {
    const mockStore = await loadMockStore()
    return mockStore.getMockSubjectById(id)
  }
  const response = await apiClient.get(`/admin/subjects/${id}`)
  return response.data
}

export async function createSubject(data) {
  if (USE_LOCAL_MOCK) {
    const mockStore = await loadMockStore()
    return mockStore.createMockSubject(data)
  }
  const response = await apiClient.post('/admin/subjects', data)
  return response.data
}

export async function updateSubject(id, data) {
  if (USE_LOCAL_MOCK) {
    const mockStore = await loadMockStore()
    return mockStore.updateMockSubject(id, data)
  }
  const response = await apiClient.patch(`/admin/subjects/${id}`, data)
  return response.data
}

export async function setSubjectStatus(id, isActive) {
  if (USE_LOCAL_MOCK) {
    const mockStore = await loadMockStore()
    return mockStore.setMockSubjectStatus(id, isActive)
  }
  const response = await apiClient.patch(`/admin/subjects/${id}/status`, { isActive })
  return response.data
}

export async function getFacultyList(filters) {
  if (USE_LOCAL_MOCK) {
    const mockStore = await loadMockStore()
    return mockStore.getMockFaculty(filters)
  }
  const response = await apiClient.get('/admin/faculty', { params: filters })
  return response.data
}

export async function getFacultyById(id) {
  if (USE_LOCAL_MOCK) {
    const mockStore = await loadMockStore()
    return mockStore.getMockFacultyById(id)
  }
  const response = await apiClient.get(`/admin/faculty/${id}`)
  return response.data
}

export async function createFaculty(data) {
  if (USE_LOCAL_MOCK) {
    const mockStore = await loadMockStore()
    return mockStore.createMockFaculty(data)
  }
  const response = await apiClient.post('/admin/faculty', data)
  return response.data
}

export async function updateFaculty(id, data) {
  if (USE_LOCAL_MOCK) {
    const mockStore = await loadMockStore()
    return mockStore.updateMockFaculty(id, data)
  }
  const response = await apiClient.patch(`/admin/faculty/${id}`, data)
  return response.data
}

export async function setFacultyStatus(id, isActive) {
  if (USE_LOCAL_MOCK) {
    const mockStore = await loadMockStore()
    return mockStore.setMockFacultyStatus(id, isActive)
  }
  const response = await apiClient.patch(`/admin/faculty/${id}/status`, { isActive })
  return response.data
}

export async function getStudents(filters) {
  if (USE_LOCAL_MOCK) {
    const mockStore = await loadMockStore()
    return mockStore.getMockStudents(filters)
  }
  const response = await apiClient.get('/admin/students', { params: filters })
  return response.data
}

export async function getStudentById(id) {
  if (USE_LOCAL_MOCK) {
    const mockStore = await loadMockStore()
    return mockStore.getMockStudentById(id)
  }
  const response = await apiClient.get(`/admin/students/${id}`)
  return response.data
}

export async function getStudentEnrollments(studentId) {
  if (USE_LOCAL_MOCK) {
    const mockStore = await loadMockStore()
    return mockStore.getMockStudentEnrollments(studentId)
  }
  const response = await apiClient.get('/admin/student-enrollments', {
    params: studentId ? { studentId } : undefined,
  })
  return response.data
}

export async function createStudent(data) {
  if (USE_LOCAL_MOCK) {
    const mockStore = await loadMockStore()
    return mockStore.createMockStudent(data)
  }
  const response = await apiClient.post('/admin/students', data)
  return response.data
}

export async function updateStudent(id, data) {
  if (USE_LOCAL_MOCK) {
    const mockStore = await loadMockStore()
    return mockStore.updateMockStudent(id, data)
  }
  const response = await apiClient.patch(`/admin/students/${id}`, data)
  return response.data
}

export async function setStudentStatus(id, isActive) {
  if (USE_LOCAL_MOCK) {
    const mockStore = await loadMockStore()
    return mockStore.setMockStudentStatus(id, isActive)
  }
  const response = await apiClient.patch(`/admin/students/${id}/status`, { isActive })
  return response.data
}

export async function transferStudent(id, transferData) {
  if (USE_LOCAL_MOCK) {
    const mockStore = await loadMockStore()
    return mockStore.transferMockStudent(id, transferData)
  }
  const response = await apiClient.post(`/admin/students/${id}/transfer`, transferData)
  return response.data
}

export async function getFacultyAllocations(filters) {
  if (USE_LOCAL_MOCK) {
    const mockStore = await loadMockStore()
    return mockStore.getMockFacultyAllocations(filters)
  }
  const response = await apiClient.get('/admin/allocations', { params: filters })
  return response.data
}

export async function createFacultyAllocation(data) {
  if (USE_LOCAL_MOCK) {
    const mockStore = await loadMockStore()
    return mockStore.createMockFacultyAllocation(data)
  }
  const response = await apiClient.post('/admin/allocations', data)
  return response.data
}

export async function updateFacultyAllocation(id, data) {
  if (USE_LOCAL_MOCK) {
    const mockStore = await loadMockStore()
    return mockStore.updateMockFacultyAllocation(id, data)
  }
  const response = await apiClient.patch(`/admin/allocations/${id}`, data)
  return response.data
}

export async function setFacultyAllocationStatus(id, isActive) {
  if (USE_LOCAL_MOCK) {
    const mockStore = await loadMockStore()
    return mockStore.setMockFacultyAllocationStatus(id, isActive)
  }
  const response = await apiClient.patch(`/admin/allocations/${id}/status`, { isActive })
  return response.data
}

export async function getAuditLogsRequest(limit = 50) {
  const response = await apiClient.get('/admin/audit-logs', {
    params: { limit },
  })
  return response.data?.logs || []
}

export async function createUserRequest(payload) {
  const response = await apiClient.post('/admin/users', payload)
  return response.data
}

export async function assignFacultyRequest(payload) {
  const response = await apiClient.post('/admin/faculty-assignments', payload)
  return response.data
}

export async function upsertTimetableRequest(payload) {
  const response = await apiClient.put('/admin/timetable', payload)
  return response.data
}

// --- MODULE G: CENTRAL TIMETABLE MANAGEMENT ---

export async function getTimetableSlots(filters = {}) {
  if (USE_LOCAL_MOCK) {
    const mockStore = await loadMockStore()
    return mockStore.getMockTimetableSlots(filters)
  }
  const response = await apiClient.get('/admin/timetable/slots', { params: filters })
  return response.data
}

export async function getTimetableSlotById(id) {
  if (USE_LOCAL_MOCK) {
    const mockStore = await loadMockStore()
    return mockStore.getMockTimetableSlotById(id)
  }
  const response = await apiClient.get(`/admin/timetable/slots/${id}`)
  return response.data
}

export async function createTimetableSlot(data) {
  if (USE_LOCAL_MOCK) {
    const mockStore = await loadMockStore()
    return mockStore.createMockTimetableSlot(data)
  }
  const response = await apiClient.post('/admin/timetable/slots', data)
  return response.data
}

export async function updateTimetableSlot(id, data) {
  if (USE_LOCAL_MOCK) {
    const mockStore = await loadMockStore()
    return mockStore.updateMockTimetableSlot(id, data)
  }
  const response = await apiClient.patch(`/admin/timetable/slots/${id}`, data)
  return response.data
}

export async function setTimetableSlotStatus(id, status) {
  if (USE_LOCAL_MOCK) {
    const mockStore = await loadMockStore()
    return mockStore.setMockTimetableSlotStatus(id, status)
  }
  const response = await apiClient.patch(`/admin/timetable/slots/${id}/status`, { status })
  return response.data
}

export async function publishTimetable(data) {
  if (USE_LOCAL_MOCK) {
    const mockStore = await loadMockStore()
    return mockStore.publishMockTimetable(data)
  }
  const response = await apiClient.post('/admin/timetable/publish', data)
  return response.data
}

export async function getTimetableVersions(filters = {}) {
  if (USE_LOCAL_MOCK) {
    const mockStore = await loadMockStore()
    return mockStore.getMockTimetableVersions(filters)
  }
  const response = await apiClient.get('/admin/timetable/versions', { params: filters })
  return response.data
}

// --- MODULE H: ATTENDANCE MANAGEMENT & CORRECTIONS ---

export async function getAdminAttendance(filters = {}) {
  if (USE_LOCAL_MOCK) {
    const mockStore = await loadMockStore()
    return mockStore.getMockAdminAttendance(filters)
  }
  const response = await apiClient.get('/admin/attendance', { params: filters })
  return response.data
}

export async function getAdminAttendanceRecord(id) {
  if (USE_LOCAL_MOCK) {
    const mockStore = await loadMockStore()
    return mockStore.getMockAdminAttendanceRecord(id)
  }
  const response = await apiClient.get(`/admin/attendance/${id}`)
  return response.data
}

export async function correctAdminAttendance(id, data) {
  if (USE_LOCAL_MOCK) {
    const mockStore = await loadMockStore()
    return mockStore.correctMockAdminAttendance(id, data)
  }
  const response = await apiClient.post(`/admin/attendance/${id}/correct`, data)
  return response.data
}

export async function getAttendanceCorrections(filters = {}) {
  if (USE_LOCAL_MOCK) {
    const mockStore = await loadMockStore()
    return mockStore.getMockAttendanceCorrections(filters)
  }
  const response = await apiClient.get('/admin/attendance/corrections', { params: filters })
  return response.data
}

// --- MODULE I: ACADEMIC CALENDAR ---

export async function getAcademicCalendarEvents(filters = {}) {
  if (USE_LOCAL_MOCK) {
    const mockStore = await loadMockStore()
    return mockStore.getMockAcademicCalendarEvents(filters)
  }
  const response = await apiClient.get('/admin/calendar/events', { params: filters })
  return response.data
}

export async function createAcademicCalendarEvent(data) {
  if (USE_LOCAL_MOCK) {
    const mockStore = await loadMockStore()
    return mockStore.createMockAcademicCalendarEvent(data)
  }
  const response = await apiClient.post('/admin/calendar/events', data)
  return response.data
}

export async function updateAcademicCalendarEvent(id, data) {
  if (USE_LOCAL_MOCK) {
    const mockStore = await loadMockStore()
    return mockStore.updateMockAcademicCalendarEvent(id, data)
  }
  const response = await apiClient.patch(`/admin/calendar/events/${id}`, data)
  return response.data
}

export async function setAcademicCalendarEventStatus(id, status) {
  if (USE_LOCAL_MOCK) {
    const mockStore = await loadMockStore()
    return mockStore.setMockAcademicCalendarEventStatus(id, status)
  }
  const response = await apiClient.patch(`/admin/calendar/events/${id}/status`, { status })
  return response.data
}

export async function deleteAcademicCalendarDraft(id) {
  if (USE_LOCAL_MOCK) {
    const mockStore = await loadMockStore()
    return mockStore.deleteMockAcademicCalendarDraft(id)
  }
  const response = await apiClient.delete(`/admin/calendar/events/${id}`)
  return response.data
}

// --- MODULE J: USER & ACCESS MANAGEMENT ---

export async function getAdminUsers(filters = {}) {
  if (USE_LOCAL_MOCK) {
    const mockStore = await loadMockStore()
    return mockStore.getMockAdminUsers(filters)
  }
  const response = await apiClient.get('/admin/users', { params: filters })
  return response.data
}

export async function getAdminUserById(id) {
  if (USE_LOCAL_MOCK) {
    const mockStore = await loadMockStore()
    return mockStore.getMockAdminUserById(id)
  }
  const response = await apiClient.get(`/admin/users/${id}`)
  return response.data
}

export async function createAdminUser(data) {
  if (USE_LOCAL_MOCK) {
    const mockStore = await loadMockStore()
    return mockStore.createMockAdminUser(data)
  }
  const response = await apiClient.post('/admin/users', data)
  return response.data
}

export async function updateAdminUser(id, data) {
  if (USE_LOCAL_MOCK) {
    const mockStore = await loadMockStore()
    return mockStore.updateMockAdminUser(id, data)
  }
  const response = await apiClient.patch(`/admin/users/${id}`, data)
  return response.data
}

export async function setAdminUserStatus(id, isActive) {
  if (USE_LOCAL_MOCK) {
    const mockStore = await loadMockStore()
    return mockStore.setMockAdminUserStatus(id, isActive)
  }
  const response = await apiClient.patch(`/admin/users/${id}/status`, { isActive })
  return response.data
}

// --- MODULE K: REPORTS & ANALYTICS ---

export async function getAdminReportSummary(filters = {}) {
  if (USE_LOCAL_MOCK) {
    const mockStore = await loadMockStore()
    return mockStore.getMockAdminReportSummary(filters)
  }
  const response = await apiClient.get('/admin/reports/summary', { params: filters })
  return response.data
}

export async function getAdminReportData(filters = {}) {
  if (USE_LOCAL_MOCK) {
    const mockStore = await loadMockStore()
    return mockStore.getMockAdminReportData(filters)
  }
  const response = await apiClient.get('/admin/reports/data', { params: filters })
  return response.data
}

// --- MODULE L: AUDIT LOGS ---

export async function getAdminAuditLogs(filters = {}) {
  if (USE_LOCAL_MOCK) {
    const mockStore = await loadMockStore()
    return mockStore.getMockAdminAuditLogs(filters)
  }
  const response = await apiClient.get('/admin/audit-logs', { params: filters })
  return response.data
}

export async function getAdminAuditLogById(id) {
  if (USE_LOCAL_MOCK) {
    const mockStore = await loadMockStore()
    return mockStore.getMockAdminAuditLogById(id)
  }
  const response = await apiClient.get(`/admin/audit-logs/${id}`)
  return response.data
}
