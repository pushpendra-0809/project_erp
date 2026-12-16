import { Analytics } from '@vercel/analytics/react'
import { AuthProvider } from './features/auth/AuthContext'
import AppRoutes from './routes/AppRoutes'

export default function App() {
  return (
    <AuthProvider>
      <AppRoutes />
      <Analytics />
    </AuthProvider>
  )
}
