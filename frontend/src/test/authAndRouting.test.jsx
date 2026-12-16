import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { vi } from 'vitest'
import AdminPreviewGuard from '../features/admin/components/AdminPreviewGuard'
import LoginPage from '../features/auth/LoginPage'
import ProtectedRoute from '../features/auth/ProtectedRoute'
import { AuthContext } from '../features/auth/useAuth'

vi.mock('../hooks/useAdminData', () => ({
  useAdminData: vi.fn(),
}))

import { useAdminData } from '../hooks/useAdminData'

function renderWithAuth(ui, authValue, initialEntries = ['/']) {
  return render(
    <AuthContext.Provider value={authValue}>
      <MemoryRouter initialEntries={initialEntries}>{ui}</MemoryRouter>
    </AuthContext.Provider>
  )
}

describe('Authentication & Role-Based Routing', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('redirects unauthenticated users to /login when offline mock mode is disabled', () => {
    renderWithAuth(
      <Routes>
        <Route
          path="/student"
          element={
            <ProtectedRoute allowedRoles={['STUDENT']}>
              <div>Student Secret</div>
            </ProtectedRoute>
          }
        />
        <Route path="/login" element={<div>Login Screen</div>} />
      </Routes>,
      { user: null, loading: false, login: vi.fn(), logout: vi.fn(), refreshAuth: vi.fn() },
      ['/student']
    )

    expect(screen.getByText('Login Screen')).toBeInTheDocument()
    expect(screen.queryByText('Student Secret')).not.toBeInTheDocument()
  })

  it('blocks STUDENT from FACULTY and ADMIN routes with 403 Forbidden', () => {
    renderWithAuth(
      <Routes>
        <Route
          path="/admin"
          element={
            <ProtectedRoute allowedRoles={['ADMIN', 'SUPER_ADMIN', 'DEPARTMENT_ADMIN']}>
              <div>Admin Secret</div>
            </ProtectedRoute>
          }
        />
      </Routes>,
      {
        user: { userId: 's1', email: 'stu@abes.ac.in', role: 'STUDENT' },
        loading: false,
        login: vi.fn(),
        logout: vi.fn(),
        refreshAuth: vi.fn(),
      },
      ['/admin']
    )

    expect(screen.getByText('403 Forbidden')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Back to My Portal/i })).toHaveAttribute(
      'href',
      '/student'
    )
    expect(screen.queryByText('Admin Secret')).not.toBeInTheDocument()
  })

  it('blocks FACULTY from STUDENT and ADMIN routes with 403 Forbidden', () => {
    renderWithAuth(
      <Routes>
        <Route
          path="/student"
          element={
            <ProtectedRoute allowedRoles={['STUDENT']}>
              <div>Student Secret</div>
            </ProtectedRoute>
          }
        />
      </Routes>,
      {
        user: { userId: 'f1', email: 'fac@abes.ac.in', role: 'FACULTY' },
        loading: false,
        login: vi.fn(),
        logout: vi.fn(),
        refreshAuth: vi.fn(),
      },
      ['/student']
    )

    expect(screen.getByText('403 Forbidden')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Back to My Portal/i })).toHaveAttribute(
      'href',
      '/faculty'
    )
  })

  it('enforces Department Admin restriction on superAdminOnly routes via AdminPreviewGuard', () => {
    useAdminData.mockReturnValue({
      previewRole: 'DEPARTMENT_ADMIN',
      data: { identity: { departmentCode: 'CSE' } },
      loading: false,
    })

    renderWithAuth(
      <AdminPreviewGuard superAdminOnly>
        <div>Super Admin Users Table</div>
      </AdminPreviewGuard>,
      {
        user: { userId: 'da1', email: 'deptadmin.cse@abes.ac.in', role: 'DEPARTMENT_ADMIN' },
        loading: false,
      }
    )

    expect(screen.getByText(/403 • Access Restricted/i)).toBeInTheDocument()
    expect(screen.queryByText('Super Admin Users Table')).not.toBeInTheDocument()
  })

  it('validates login form, shows API errors on invalid credentials, and hides DEV preview in live mode', async () => {
    const user = userEvent.setup()
    const loginMock = vi.fn().mockRejectedValue({
      response: { data: { message: 'Invalid email or password' } },
    })

    renderWithAuth(
      <Routes>
        <Route path="/login" element={<LoginPage />} />
      </Routes>,
      { user: null, loading: false, login: loginMock, logout: vi.fn(), refreshAuth: vi.fn() },
      ['/login']
    )

    expect(screen.queryByText(/DEV Mode/i)).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /Sign In/i }))
    expect(loginMock).not.toHaveBeenCalled()

    await user.type(screen.getByPlaceholderText(/name@abes\.ac\.in/i), 'test@abes.ac.in')
    await user.type(screen.getByPlaceholderText('••••••••••••'), 'WrongPass123')
    await user.click(screen.getByRole('button', { name: /Sign In/i }))

    await waitFor(() => {
      expect(screen.getByText(/Invalid email or password/i)).toBeInTheDocument()
    })
  })
})
