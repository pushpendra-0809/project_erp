import apiClient from './apiClient'

const MOCK_STORE_PATH = '/src/data/mock/adminMockStore.js'
const USE_LOCAL_MOCK =
  import.meta.env.DEV &&
  (import.meta.env.VITE_USE_LOCAL_ADMIN_DATA === 'true' ||
    import.meta.env.VITE_USE_LOCAL_STUDENT_DATA === 'true')

export function isAdminLocalMockMode() {
  return USE_LOCAL_MOCK
}

async function loadMockStore() {
  if (
    !import.meta.env.DEV ||
    (import.meta.env.VITE_USE_LOCAL_ADMIN_DATA !== 'true' &&
      import.meta.env.VITE_USE_LOCAL_STUDENT_DATA !== 'true')
  ) {
    return null
  }
  return import(/* @vite-ignore */ MOCK_STORE_PATH)
}

function mapCalendarCategory(value) {
  const upper = String(value || '')
    .trim()
    .toUpperCase()
  if (upper === 'EXAMINATION') return 'EXAM'
  if (upper === 'ACADEMIC_EVENT' || upper === 'REGISTRATION' || upper === 'DEADLINE') {
    return 'ACADEMIC'
  }
  if (upper === 'WORKSHOP' || upper === 'OTHER') return 'EVENT'
  if (['ACADEMIC', 'EXAM', 'HOLIDAY', 'EVENT', 'ADMINISTRATIVE'].includes(upper)) {
    return upper
  }
  return 'ACADEMIC'
}

function toIsoDateTime(value, endOfDay = false) {
  if (!value) return undefined
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return endOfDay ? `${value}T23:59:59.000Z` : `${value}T09:00:00.000Z`
  }
  return value
}

export async function getAdminDashboardData(previewRole) {
  if (USE_LOCAL_MOCK) {
    const mockStore = await loadMockStore()
    if (mockStore?.getMockAdminDashboard) {
      return mockStore.getMockAdminDashboard(previewRole)
    }
  }

  const response = await apiClient.get('/admin/dashboard')
  const payload = response.data || {}
  const scope = payload.scope || 'ALL'
  const summary = payload.summary || {}
  return {
    identity: {
      fullName: scope === 'ALL' ? 'Institution Administrator' : `${scope} Department Admin`,
      role: scope === 'ALL' ? 'SUPER_ADMIN' : 'DEPARTMENT_ADMIN',
      roleLabel: scope === 'ALL' ? 'Super Admin' : `${scope} Department Admin`,
      departmentCode: scope,
      departmentName: scope === 'ALL' ? 'All Departments' : `${scope} Department`,
    },
    totals: {
      departments: summary.totalDepartments ?? 0,
      students: summary.totalStudents ?? 0,
      activeStudents: summary.activeStudents ?? 0,
      inactiveStudents: summary.inactiveStudents ?? 0,
      faculty: summary.totalFaculty ?? 0,
      activeClasses: 0,
      activeSubjects: 0,
      activeAllocations: 0,
      pendingTasks: 0,
    },
    attendanceOverview: payload.attendanceOverview || {
      totalRecords: 0,
      totalPresent: 0,
      totalAbsent: 0,
      totalConducted: 0,
      averagePercentage: 0,
    },
    recentActivity: payload.recentActivity || [],
    departments: [],
    pendingTasks: [],
    activeSession: '2026-27',
    isDemoData: false,
  }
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

export async function getFacultyList(filters = {}) {
  if (USE_LOCAL_MOCK) {
    const mockStore = await loadMockStore()
    return mockStore.getMockFaculty(filters)
  }
  const response = await apiClient.get('/admin/faculty', { params: filters })
  const rows = (response.data?.data || []).map((f) => ({
    ...f,
    email: f.user?.email || '',
    isActive: f.user?.isActive ?? true,
    departmentCode: f.department,
    assignmentsCount: f._count?.assignments ?? 0,
  }))
  return {
    data: rows,
    meta: response.data?.meta || { page: 1, limit: 20, total: rows.length, totalPages: 1 },
  }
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

export async function getStudents(filters = {}) {
  if (USE_LOCAL_MOCK) {
    const mockStore = await loadMockStore()
    return mockStore.getMockStudents(filters)
  }
  const response = await apiClient.get('/admin/students', { params: filters })
  const rows = (response.data?.data || []).map((s) => ({
    ...s,
    admissionNo: s.rollNumber,
    email: s.user?.email || '',
    isActive: s.user?.isActive ?? true,
    sectionCode: s.section,
    departmentCode: s.section?.split('-')[0] || '',
    sessionName: s.session,
  }))
  return {
    data: rows,
    meta: response.data?.meta || { page: 1, limit: 20, total: rows.length, totalPages: 1 },
  }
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
  const response = await apiClient.get('/admin/faculty-assignments', {
    params: filters?.section ? { section: filters.section } : undefined,
  })
  const rows = response.data?.assignments || []
  return rows.map((a) => ({
    ...a,
    sectionCode: a.section,
    departmentCode: a.faculty?.department || '',
    employeeCode: a.faculty?.employeeCode || '',
    facultyName: a.faculty?.fullName || '',
    subjectCode: a.subject?.code || '',
    subjectName: a.subject?.name || '',
    isActive: true,
  }))
}

export async function createFacultyAllocation(data) {
  if (USE_LOCAL_MOCK) {
    const mockStore = await loadMockStore()
    return mockStore.createMockFacultyAllocation(data)
  }
  const response = await apiClient.post('/admin/faculty-assignments', {
    employeeCode: data.employeeCode,
    subjectCode: data.subjectCode,
    section: data.section || data.sectionCode,
  })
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

const DAY_TO_SHORT = {
  MONDAY: 'MON',
  TUESDAY: 'TUE',
  WEDNESDAY: 'WED',
  THURSDAY: 'THU',
  FRIDAY: 'FRI',
  SATURDAY: 'SAT',
}

const SHORT_TO_DAY = {
  MON: 'Monday',
  TUE: 'Tuesday',
  WED: 'Wednesday',
  THU: 'Thursday',
  FRI: 'Friday',
  SAT: 'Saturday',
}

function normalizeTimetableDay(value) {
  const upper = String(value || '')
    .trim()
    .toUpperCase()
  return DAY_TO_SHORT[upper] || upper
}

function toBackendTimetableDay(value) {
  const upper = String(value || '')
    .trim()
    .toUpperCase()
  return SHORT_TO_DAY[upper] || value
}

export async function getTimetableSlots(filters = {}) {
  if (USE_LOCAL_MOCK) {
    const mockStore = await loadMockStore()
    return mockStore.getMockTimetableSlots(filters)
  }
  const response = await apiClient.get('/admin/timetable/slots', { params: filters })
  return (response.data || []).map((s) => {
    const [startTime = '', endTime = ''] = String(s.timeRange || '').split('-')
    return {
      ...s,
      dayOfWeek: normalizeTimetableDay(s.dayOfWeek),
      sectionCode: s.section,
      slotType: s.type,
      startTime: s.startTime || startTime.trim(),
      endTime: s.endTime || endTime.trim(),
    }
  })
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
  const timeRange =
    data.timeRange || (data.startTime && data.endTime ? `${data.startTime}-${data.endTime}` : '')
  const response = await apiClient.post('/admin/timetable/slots', {
    section: data.section || data.sectionCode,
    groupName: data.groupName || 'All',
    dayOfWeek: toBackendTimetableDay(data.dayOfWeek),
    periodNumber: Number(data.periodNumber || 1),
    timeRange,
    subjectCode: data.subjectCode,
    facultyName: data.facultyName,
    room: data.room,
    type: data.type || data.slotType || 'THEORY',
    status: data.status || 'DRAFT',
  })
  return response.data
}

export async function updateTimetableSlot(id, data) {
  if (USE_LOCAL_MOCK) {
    const mockStore = await loadMockStore()
    return mockStore.updateMockTimetableSlot(id, data)
  }
  const timeRange =
    data.timeRange || (data.startTime && data.endTime ? `${data.startTime}-${data.endTime}` : '')
  const response = await apiClient.patch(`/admin/timetable/slots/${id}`, {
    section: data.section || data.sectionCode,
    groupName: data.groupName || 'All',
    dayOfWeek: toBackendTimetableDay(data.dayOfWeek),
    periodNumber: Number(data.periodNumber || 1),
    timeRange,
    subjectCode: data.subjectCode,
    facultyName: data.facultyName,
    room: data.room,
    type: data.type || data.slotType || 'THEORY',
    ...(data.status ? { status: data.status } : {}),
  })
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
  const rows = (response.data?.data || []).map((r) => ({
    ...r,
    exempt: r.exempt ?? 0,
    rollNumber: r.student?.rollNumber || '',
    studentName: r.student?.fullName || '',
    classLabel: r.student?.section || '',
    departmentCode: r.student?.section?.split('-')[0] || '',
    subjectLabel: r.subject ? `${r.subject.code} - ${r.subject.name}` : '',
    attendanceDate: r.updatedAt ? String(r.updatedAt).slice(0, 10) : '',
  }))
  return {
    data: rows,
    summary: response.data?.summary || null,
    meta: response.data?.meta || { page: 1, limit: 20, total: rows.length, totalPages: 1 },
  }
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
  const rows = (response.data?.data || []).map((e) => {
    const startDate = e.eventDate ? String(e.eventDate).slice(0, 10) : ''
    return {
      ...e,
      eventType: e.category,
      status: e.status || 'PUBLISHED',
      audience: e.departmentScope || 'ALL',
      startDate,
      endDate: e.endDate ? String(e.endDate).slice(0, 10) : startDate,
    }
  })
  return {
    data: rows,
    meta: response.data?.meta || { page: 1, limit: 50, total: rows.length, totalPages: 1 },
  }
}

export async function createAcademicCalendarEvent(data) {
  if (USE_LOCAL_MOCK) {
    const mockStore = await loadMockStore()
    return mockStore.createMockAcademicCalendarEvent(data)
  }
  const payload = {
    title: data.title,
    ...(data.description ? { description: data.description } : {}),
    category: data.category || mapCalendarCategory(data.eventType),
    eventDate: toIsoDateTime(data.eventDate || data.startDate),
    ...(data.endDate ? { endDate: toIsoDateTime(data.endDate, true) } : {}),
    ...(data.location ? { location: data.location } : {}),
    ...(data.departmentScope ? { departmentScope: data.departmentScope } : {}),
  }
  const response = await apiClient.post('/admin/calendar/events', payload)
  return response.data
}

export async function updateAcademicCalendarEvent(id, data) {
  if (USE_LOCAL_MOCK) {
    const mockStore = await loadMockStore()
    return mockStore.updateMockAcademicCalendarEvent(id, data)
  }
  const payload = {
    ...(data.title !== undefined ? { title: data.title } : {}),
    ...(data.description !== undefined ? { description: data.description } : {}),
    ...(data.category !== undefined || data.eventType !== undefined
      ? { category: data.category || mapCalendarCategory(data.eventType) }
      : {}),
    ...(data.eventDate !== undefined || data.startDate !== undefined
      ? { eventDate: toIsoDateTime(data.eventDate || data.startDate) }
      : {}),
    ...(data.endDate !== undefined ? { endDate: toIsoDateTime(data.endDate, true) } : {}),
    ...(data.location !== undefined ? { location: data.location } : {}),
    ...(data.departmentScope !== undefined ? { departmentScope: data.departmentScope } : {}),
  }
  const response = await apiClient.patch(`/admin/calendar/events/${id}`, payload)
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
  const users = response.data?.users || []
  return users.map((u) => ({
    ...u,
    displayName: u.studentProfile?.fullName || u.facultyProfile?.fullName || u.email,
    username: u.email?.split('@')[0] || '',
    departmentCode:
      u.departmentScope ||
      u.facultyProfile?.department ||
      u.studentProfile?.section?.split('-')[0] ||
      '',
    linkedFacultyId: u.facultyProfile?.id || null,
    linkedStudentId: u.studentProfile?.id || null,
    rollNumber: u.studentProfile?.rollNumber || null,
    employeeCode: u.facultyProfile?.employeeCode || null,
  }))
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
  const logs = response.data?.logs || []
  return logs.map((l) => ({
    ...l,
    timestamp: l.createdAt,
    entityType: l.resource,
    entityLabel: l.resourceId || l.resource,
    actorName: l.actor?.email || 'System',
    actorRole: l.actor?.role || 'SYSTEM',
    description:
      l.metadata && typeof l.metadata === 'object'
        ? Object.entries(l.metadata)
            .slice(0, 3)
            .map(([k, v]) => `${k}: ${typeof v === 'object' ? JSON.stringify(v) : v}`)
            .join(' • ')
        : `${l.action} on ${l.resource}`,
  }))
}

export async function getAdminAuditLogById(id) {
  if (USE_LOCAL_MOCK) {
    const mockStore = await loadMockStore()
    return mockStore.getMockAdminAuditLogById(id)
  }
  const response = await apiClient.get(`/admin/audit-logs/${id}`)
  return response.data
}
