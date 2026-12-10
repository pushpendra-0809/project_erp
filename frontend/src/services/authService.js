import apiClient from './apiClient'

export async function loginRequest(email, password) {
  const response = await apiClient.post('/auth/login', { email, password })
  return response.data?.user ?? null
}

export async function logoutRequest() {
  await apiClient.post('/auth/logout')
}

export async function getCurrentUserRequest() {
  const response = await apiClient.get('/auth/me')
  return response.data?.user ?? null
}
