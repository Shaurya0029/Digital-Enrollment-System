import type { ReactElement } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import type { Role } from '../constants/roles'

interface RoleGuardProps {
  allowedRoles: Role[]
  children?: ReactElement
}

/**
 * Single route guard for the whole app, replacing the old ProtectedRoute /
 * HRProtectedRoute / RequireRole trio. Supports both usage styles:
 * - wrap a single route's element: <RoleGuard allowedRoles={[...]}><Page/></RoleGuard>
 * - wrap a group of nested routes: <Route element={<RoleGuard allowedRoles={[...]} />}>...</Route>
 */
export default function RoleGuard({ allowedRoles, children }: RoleGuardProps) {
  const { token, role, loading } = useAuth()
  const location = useLocation()

  if (loading) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', color: '#6b7280' }}>
        Loading...
      </div>
    )
  }

  if (!token) {
    return <Navigate to="/login" replace state={{ from: location }} />
  }

  if (!role || !allowedRoles.includes(role)) {
    return <Navigate to="/unauthorized" replace />
  }

  return children ?? <Outlet />
}
