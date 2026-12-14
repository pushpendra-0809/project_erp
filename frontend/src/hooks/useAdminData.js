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
  const isOfflineMockMode =
    !user && import.meta.env.DEV && import.meta.env.VITE_USE_LOCAL_STUDENT_DATA === 'true'
  const [data, setData] = useState(null)
  const [departments, setDepartments] = useState([])
  const [branches, setBranches] = useState([])
  const [academicSessions, setAcademicSessions] = useState([])
  const [classes, setClasses] = useState([])
  const [groups, setGroups] = useState([])
  const [subjects, setSubjects] = useState([])
  const [faculty, setFaculty] = useState([])
  const [students, setStudents] = useState([])
  const [studentEnrollments, setStudentEnrollments] = useState([])
  const [facultyAllocations, setFacultyAllocations] = useState([])
  const [timetableSlots, setTimetableSlots] = useState([])
  const [timetableVersions, setTimetableVersions] = useState([])
  const [adminAttendanceRecords, setAdminAttendanceRecords] = useState([])
  const [attendanceCorrections, setAttendanceCorrections] = useState([])
  const [academicCalendarEvents, setAcademicCalendarEvents] = useState([])
  const [adminUsers, setAdminUsers] = useState([])
  const [adminAuditLogs, setAdminAuditLogs] = useState([])
  const [previewRole, setPreviewRoleState] = useState('SUPER_ADMIN')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const fetchAll = useCallback(
    async (roleOverride) => {
      const resolvedRole = isOfflineMockMode
        ? roleOverride || (await getDevAdminPreviewRole())
        : 'SUPER_ADMIN'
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
      }
    },
    [isOfflineMockMode]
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
      setStudents(studentList)
      setStudentEnrollments(enrollmentList)
      setFacultyAllocations(allocationList)
      setTimetableSlots(ttSlotList)
      setTimetableVersions(ttVersionList)
      setAdminAttendanceRecords(attendanceList)
      setAttendanceCorrections(correctionList)
      setAcademicCalendarEvents(calendarList)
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
    students,
    studentEnrollments,
    facultyAllocations,
    timetableSlots,
    timetableVersions,
    adminAttendanceRecords,
    attendanceCorrections,
    academicCalendarEvents,
    adminUsers,
    adminAuditLogs,
    previewRole,
    switchPreviewRole,
    loading,
    error,
    refresh,
    ...actions,
  }
}
