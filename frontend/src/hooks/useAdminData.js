import { useCallback, useEffect, useMemo, useState } from 'react'
import { useAuth } from '../features/auth/useAuth'
import {
  correctAdminAttendance,
  createAcademicCalendarEvent,
  createAcademicSession,
  createAdminUser,
  createBranch,
  createClass,
  createDepartment,
  createFaculty,
  createFacultyAllocation,
  createGroup,
  createStudent,
  createSubject,
  createTimetableSlot,
  deleteAcademicCalendarDraft,
  getAcademicCalendarEvents,
  getAcademicSessions,
  getAdminAttendance,
  getAdminAuditLogs,
  getAdminDashboardData,
  getAdminUsers,
  getAttendanceCorrections,
  getBranches,
  getClasses,
  getDepartments,
  getDevAdminPreviewRole,
  getFacultyAllocations,
  getFacultyList,
  getGroups,
  getStudentEnrollments,
  getStudents,
  getSubjects,
  getTimetableSlots,
  getTimetableVersions,
  isAdminLocalMockMode,
  publishTimetable,
  setAcademicCalendarEventStatus,
  setAcademicSessionStatus,
  setAdminUserStatus,
  setBranchStatus,
  setClassStatus,
  setDepartmentStatus,
  setDevAdminPreviewRole,
  setFacultyAllocationStatus,
  setFacultyStatus,
  setGroupStatus,
  setStudentStatus,
  setSubjectStatus,
  setTimetableSlotStatus,
  transferStudent,
  updateAcademicCalendarEvent,
  updateAcademicSession,
  updateAdminUser,
  updateBranch,
  updateClass,
  updateDepartment,
  updateFaculty,
  updateFacultyAllocation,
  updateGroup,
  updateStudent,
  updateSubject,
  updateTimetableSlot,
} from '../services/adminService'

const ROLE_EVENT = 'abes-admin-preview-role-change'
const DATA_EVENT = 'abes-admin-store-change'

function withDataRefresh(fn) {
  return async (...args) => {
    const res = await fn(...args)
    window.dispatchEvent(new CustomEvent(DATA_EVENT))
    return res
  }
}

export function useAdminData() {
  const { user } = useAuth()
  const isOfflineMockMode = !user && isAdminLocalMockMode()
  const [data, setData] = useState(null)
  const [departments, setDepartments] = useState([])
  const [branches, setBranches] = useState([])
  const [academicSessions, setAcademicSessions] = useState([])
  const [classes, setClasses] = useState([])
  const [groups, setGroups] = useState([])
  const [subjects, setSubjects] = useState([])
  const [faculty, setFaculty] = useState([])
  const [facultyMeta, setFacultyMeta] = useState(null)
  const [students, setStudents] = useState([])
  const [studentsMeta, setStudentsMeta] = useState(null)
  const [studentEnrollments, setStudentEnrollments] = useState([])
  const [facultyAllocations, setFacultyAllocations] = useState([])
  const [timetableSlots, setTimetableSlots] = useState([])
  const [timetableVersions, setTimetableVersions] = useState([])
  const [adminAttendanceRecords, setAdminAttendanceRecords] = useState([])
  const [attendanceSummary, setAttendanceSummary] = useState(null)
  const [attendanceMeta, setAttendanceMeta] = useState(null)
  const [attendanceCorrections, setAttendanceCorrections] = useState([])
  const [academicCalendarEvents, setAcademicCalendarEvents] = useState([])
  const [calendarMeta, setCalendarMeta] = useState(null)
  const [adminUsers, setAdminUsers] = useState([])
  const [adminAuditLogs, setAdminAuditLogs] = useState([])
  const [previewRole, setPreviewRoleState] = useState('SUPER_ADMIN')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const fetchAll = useCallback(
    async (roleOverride) => {
      if (!isOfflineMockMode) {
        const liveRole = user?.role === 'DEPARTMENT_ADMIN' ? 'DEPARTMENT_ADMIN' : 'SUPER_ADMIN'
        const isSuper = liveRole === 'SUPER_ADMIN'
        const [
          dashboard,
          deptList,
          branchList,
          sessionList,
          classList,
          groupList,
          subjectList,
          facultyRes,
          studentRes,
          allocationList,
          ttSlotList,
          ttVersionList,
          attendanceRes,
          correctionList,
          calendarRes,
          userList,
          auditList,
        ] = await Promise.all([
          getAdminDashboardData(liveRole),
          getDepartments(),
          getBranches(),
          getAcademicSessions(),
          getClasses(),
          getGroups(),
          getSubjects(),
          getFacultyList({ page: 1, limit: 100 }),
          getStudents({ page: 1, limit: 100 }),
          getFacultyAllocations(),
          getTimetableSlots(),
          getTimetableVersions(),
          getAdminAttendance({ page: 1, limit: 100 }),
          getAttendanceCorrections(),
          getAcademicCalendarEvents({ page: 1, limit: 100 }),
          isSuper ? getAdminUsers({ page: 1, limit: 100 }) : Promise.resolve([]),
          isSuper ? getAdminAuditLogs({ limit: 50 }) : Promise.resolve([]),
        ])
        const normalizedDashboard = {
          ...dashboard,
          totals: {
            ...(dashboard?.totals || {}),
            departments: deptList.length || dashboard?.totals?.departments || 0,
            activeClasses: classList.filter((c) => c.isActive !== false).length,
            activeSubjects: subjectList.filter((s) => s.isActive !== false).length,
            activeAllocations: allocationList.filter((a) => a.isActive !== false).length,
          },
        }
        return {
          resolvedRole: liveRole,
          dashboard: normalizedDashboard,
          deptList,
          branchList,
          sessionList,
          classList,
          groupList,
          subjectList,
          facultyList: facultyRes?.data || [],
          facultyMetaValue: facultyRes?.meta || null,
          studentList: studentRes?.data || [],
          studentsMetaValue: studentRes?.meta || null,
          enrollmentList: [],
          allocationList,
          ttSlotList,
          ttVersionList,
          attendanceList: attendanceRes?.data || [],
          attendanceSummaryValue: attendanceRes?.summary || null,
          attendanceMetaValue: attendanceRes?.meta || null,
          correctionList,
          calendarList: calendarRes?.data || [],
          calendarMetaValue: calendarRes?.meta || null,
          userList,
          auditList,
        }
      }

      const resolvedRole = roleOverride || (await getDevAdminPreviewRole())
      const isSuper = resolvedRole === 'SUPER_ADMIN'
      const [
        dashboard,
        deptList,
        branchList,
        sessionList,
        classList,
        groupList,
        subjectList,
        facultyList,
        studentList,
        enrollmentList,
        allocationList,
        ttSlotList,
        ttVersionList,
        attendanceList,
        correctionList,
        calendarList,
        userList,
        auditList,
      ] = await Promise.all([
        getAdminDashboardData(resolvedRole),
        getDepartments(),
        getBranches(),
        getAcademicSessions(),
        getClasses(),
        getGroups(),
        getSubjects(),
        getFacultyList(),
        getStudents(),
        getStudentEnrollments(),
        getFacultyAllocations(),
        getTimetableSlots(),
        getTimetableVersions(),
        getAdminAttendance(),
        getAttendanceCorrections(),
        getAcademicCalendarEvents(),
        isSuper ? getAdminUsers() : Promise.resolve([]),
        isSuper ? getAdminAuditLogs() : Promise.resolve([]),
      ])
      return {
        resolvedRole,
        dashboard,
        deptList,
        branchList,
        sessionList,
        classList,
        groupList,
        subjectList,
        facultyList,
        facultyMetaValue: null,
        studentList,
        studentsMetaValue: null,
        enrollmentList,
        allocationList,
        ttSlotList,
        ttVersionList,
        attendanceList,
        attendanceSummaryValue: null,
        attendanceMetaValue: null,
        correctionList,
        calendarList,
        calendarMetaValue: null,
        userList,
        auditList,
      }
    },
    [isOfflineMockMode, user?.role]
  )

  const applyFetched = useCallback(
    ({
      resolvedRole,
      dashboard,
      deptList,
      branchList,
      sessionList,
      classList,
      groupList,
      subjectList,
      facultyList,
      facultyMetaValue,
      studentList,
      studentsMetaValue,
      enrollmentList,
      allocationList,
      ttSlotList,
      ttVersionList,
      attendanceList,
      attendanceSummaryValue,
      attendanceMetaValue,
      correctionList,
      calendarList,
      calendarMetaValue,
      userList,
      auditList,
    }) => {
      if (resolvedRole) setPreviewRoleState(resolvedRole)
      setData(dashboard)
      setDepartments(deptList)
      setBranches(branchList)
      setAcademicSessions(sessionList)
      setClasses(classList)
      setGroups(groupList)
      setSubjects(subjectList)
      setFaculty(facultyList)
      setFacultyMeta(facultyMetaValue)
      setStudents(studentList)
      setStudentsMeta(studentsMetaValue)
      setStudentEnrollments(enrollmentList)
      setFacultyAllocations(allocationList)
      setTimetableSlots(ttSlotList)
      setTimetableVersions(ttVersionList)
      setAdminAttendanceRecords(attendanceList)
      setAttendanceSummary(attendanceSummaryValue)
      setAttendanceMeta(attendanceMetaValue)
      setAttendanceCorrections(correctionList)
      setAcademicCalendarEvents(calendarList)
      setCalendarMeta(calendarMetaValue)
      setAdminUsers(userList)
      setAdminAuditLogs(auditList)
      setError('')
    },
    []
  )

  const refresh = useCallback(
    async (roleOverride) => {
      try {
        const res = await fetchAll(roleOverride)
        applyFetched(res)
      } catch (err) {
        setError(err?.message || 'Unable to load admin portal data.')
      } finally {
        setLoading(false)
      }
    },
    [fetchAll, applyFetched]
  )

  useEffect(() => {
    let active = true
    fetchAll()
      .then((res) => {
        if (active) applyFetched(res)
      })
      .catch((err) => {
        if (active) setError(err?.message || 'Unable to load admin portal data.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [fetchAll, applyFetched])

  useEffect(() => {
    const handleRoleChange = (event) => {
      refresh(event.detail?.role)
    }
    const handleDataChange = () => {
      refresh()
    }
    window.addEventListener(ROLE_EVENT, handleRoleChange)
    window.addEventListener(DATA_EVENT, handleDataChange)
    return () => {
      window.removeEventListener(ROLE_EVENT, handleRoleChange)
      window.removeEventListener(DATA_EVENT, handleDataChange)
    }
  }, [refresh])

  const switchPreviewRole = useCallback(
    async (nextRole) => {
      if (!isOfflineMockMode) return
      const saved = await setDevAdminPreviewRole(nextRole)
      setPreviewRoleState(saved)
      window.dispatchEvent(new CustomEvent(ROLE_EVENT, { detail: { role: saved } }))
    },
    [isOfflineMockMode]
  )

  const actions = useMemo(
    () => ({
      createDepartment: withDataRefresh(createDepartment),
      updateDepartment: withDataRefresh(updateDepartment),
      setDepartmentStatus: withDataRefresh(setDepartmentStatus),
      createBranch: withDataRefresh(createBranch),
      updateBranch: withDataRefresh(updateBranch),
      setBranchStatus: withDataRefresh(setBranchStatus),
      createAcademicSession: withDataRefresh(createAcademicSession),
      updateAcademicSession: withDataRefresh(updateAcademicSession),
      setAcademicSessionStatus: withDataRefresh(setAcademicSessionStatus),
      createClass: withDataRefresh(createClass),
      updateClass: withDataRefresh(updateClass),
      setClassStatus: withDataRefresh(setClassStatus),
      createGroup: withDataRefresh(createGroup),
      updateGroup: withDataRefresh(updateGroup),
      setGroupStatus: withDataRefresh(setGroupStatus),
      createSubject: withDataRefresh(createSubject),
      updateSubject: withDataRefresh(updateSubject),
      setSubjectStatus: withDataRefresh(setSubjectStatus),
      createFaculty: withDataRefresh(createFaculty),
      updateFaculty: withDataRefresh(updateFaculty),
      setFacultyStatus: withDataRefresh(setFacultyStatus),
      createStudent: withDataRefresh(createStudent),
      updateStudent: withDataRefresh(updateStudent),
      setStudentStatus: withDataRefresh(setStudentStatus),
      transferStudent: withDataRefresh(transferStudent),
      createFacultyAllocation: withDataRefresh(createFacultyAllocation),
      updateFacultyAllocation: withDataRefresh(updateFacultyAllocation),
      setFacultyAllocationStatus: withDataRefresh(setFacultyAllocationStatus),
      createTimetableSlot: withDataRefresh(createTimetableSlot),
      updateTimetableSlot: withDataRefresh(updateTimetableSlot),
      setTimetableSlotStatus: withDataRefresh(setTimetableSlotStatus),
      publishTimetable: withDataRefresh(publishTimetable),
      correctAdminAttendance: withDataRefresh(correctAdminAttendance),
      createAcademicCalendarEvent: withDataRefresh(createAcademicCalendarEvent),
      updateAcademicCalendarEvent: withDataRefresh(updateAcademicCalendarEvent),
      setAcademicCalendarEventStatus: withDataRefresh(setAcademicCalendarEventStatus),
      deleteAcademicCalendarDraft: withDataRefresh(deleteAcademicCalendarDraft),
      createAdminUser: withDataRefresh(createAdminUser),
      updateAdminUser: withDataRefresh(updateAdminUser),
      setAdminUserStatus: withDataRefresh(setAdminUserStatus),
    }),
    []
  )

  return {
    data,
    departments,
    branches,
    academicSessions,
    classes,
    groups,
    subjects,
    faculty,
    facultyMeta,
    students,
    studentsMeta,
    studentEnrollments,
    facultyAllocations,
    timetableSlots,
    timetableVersions,
    adminAttendanceRecords,
    attendanceSummary,
    attendanceMeta,
    attendanceCorrections,
    academicCalendarEvents,
    calendarMeta,
    adminUsers,
    adminAuditLogs,
    previewRole,
    switchPreviewRole,
    loading,
    error,
    refresh,
    fetchStudentsPage: async (filters) => {
      const res = await getStudents(filters)
      if (Array.isArray(res)) {
        setStudents(res)
        return { data: res, meta: null }
      }
      setStudents(res.data || [])
      setStudentsMeta(res.meta || null)
      return res
    },
    fetchFacultyPage: async (filters) => {
      const res = await getFacultyList(filters)
      if (Array.isArray(res)) {
        setFaculty(res)
        return { data: res, meta: null }
      }
      setFaculty(res.data || [])
      setFacultyMeta(res.meta || null)
      return res
    },
    fetchAttendancePage: async (filters) => {
      const res = await getAdminAttendance(filters)
      if (Array.isArray(res)) {
        setAdminAttendanceRecords(res)
        return { data: res, summary: null, meta: null }
      }
      setAdminAttendanceRecords(res.data || [])
      setAttendanceSummary(res.summary || null)
      setAttendanceMeta(res.meta || null)
      return res
    },
    fetchCalendarPage: async (filters) => {
      const res = await getAcademicCalendarEvents(filters)
      if (Array.isArray(res)) {
        setAcademicCalendarEvents(res)
        return { data: res, meta: null }
      }
      setAcademicCalendarEvents(res.data || [])
      setCalendarMeta(res.meta || null)
      return res
    },
    ...actions,
  }
}
