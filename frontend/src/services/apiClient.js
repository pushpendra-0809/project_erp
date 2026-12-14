import axios from 'axios'

export const AUTH_UNAUTHORIZED_EVENT = 'abes:auth-unauthorized'
const UNAUTHORIZED_COOLDOWN_MS = 500
let lastUnauthorizedDispatchAt = 0

const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api',
  timeout: 15000,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
})

apiClient.interceptors.request.use(
  (config) => {
    if (config.data instanceof FormData && config.headers) {
      delete config.headers['Content-Type']
    }
    return config
  },
  (error) => Promise.reject(error)
)

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error?.response?.status
    const requestUrl = String(error?.config?.url || '')
    const isAuthEndpoint =
      requestUrl.includes('/auth/login') ||
      requestUrl.includes('/auth/me') ||
      requestUrl.includes('/auth/logout')

    if (status === 401 && !isAuthEndpoint && typeof window !== 'undefined') {
      const now = Date.now()
      if (now - lastUnauthorizedDispatchAt >= UNAUTHORIZED_COOLDOWN_MS) {
        lastUnauthorizedDispatchAt = now
        window.dispatchEvent(new CustomEvent(AUTH_UNAUTHORIZED_EVENT))
      }
    }
    return Promise.reject(error)
  }
)

export default apiClient
