import { useCallback, useEffect, useState } from 'react'
import {
  getFacultyDashboardData,
  saveFacultySessionAttendance,
  updateFacultyAttendance,
  updateFacultyMarks,
} from '../services/facultyService'

export function useFacultyData() {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const refresh = useCallback(async () => {
    setLoading(true)
    try {
      const result = await getFacultyDashboardData()
      setData(result)
      setError('')
    } catch (err) {
      setError(err?.message || 'Unable to load faculty portal data.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    let active = true

    getFacultyDashboardData()
      .then((result) => {
        if (active) {
          setData(result)
          setError('')
          setLoading(false)
        }
      })
      .catch((err) => {
        if (active) {
          setError(err?.message || 'Unable to load faculty portal data.')
          setLoading(false)
        }
      })

    return () => {
      active = false
    }
  }, [])

  const saveAttendance = useCallback(
    async (payload) => {
      const updated = await updateFacultyAttendance(payload)
      await refresh()
      return updated
    },
    [refresh]
  )

  const saveSessionAttendance = useCallback(async (payload) => {
    const saved = await saveFacultySessionAttendance(payload)
    const result = await getFacultyDashboardData()
    setData(result)
    setError('')
    return saved
  }, [])

  const saveMarks = useCallback(
    async (payload) => {
      const updated = await updateFacultyMarks(payload)
      await refresh()
      return updated
    },
    [refresh]
  )

  return { data, loading, error, refresh, saveAttendance, saveSessionAttendance, saveMarks }
}
