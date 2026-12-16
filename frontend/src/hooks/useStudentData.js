import { useCallback, useEffect, useState } from 'react'
import { getStudentDashboardData } from '../services/studentService'

export function useStudentData() {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const result = await getStudentDashboardData()
      setData(result)
    } catch (err) {
      const status = err?.response?.status
      if (status === 403) {
        setError('You do not have permission to view student academic records.')
      } else {
        setError('Unable to load student academic data. Please try again.')
      }
      setData(null)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    let active = true

    getStudentDashboardData()
      .then((result) => {
        if (active) {
          setData(result)
          setError('')
          setLoading(false)
        }
      })
      .catch((err) => {
        if (active) {
          const status = err?.response?.status
          setError(
            status === 403
              ? 'You do not have permission to view student academic records.'
              : 'Unable to load student academic data. Please try again.'
          )
          setData(null)
          setLoading(false)
        }
      })

    return () => {
      active = false
    }
  }, [])

  return { data, loading, error, refresh: load }
}
