import type { ReactNode } from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import { useAuth } from './context/AuthContext'
import { OfflineIndicator } from './components/OfflineIndicator'

import Login from './pages/Login'

// Field tech pages
import FieldDashboard from './pages/field/Dashboard'
import NewTicket from './pages/field/NewTicket'
import TicketDetail from './pages/field/TicketDetail'
import EscalationWait from './pages/field/EscalationWait'

// Back-office pages
import SupervisorDashboard from './pages/backoffice/SupervisorDashboard'
import EscalationQueue from './pages/backoffice/EscalationQueue'
import AuditLog from './pages/backoffice/AuditLog'
import LiveOpsTheater from './pages/backoffice/LiveOpsTheater'

function RequireAuth({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  if (!user) return <Navigate to="/login" replace />
  return <>{children}</>
}

function RequireRole({
  role,
  children,
}: {
  role: 'tech' | 'supervisor'
  children: ReactNode
}) {
  const { user } = useAuth()
  if (!user) return <Navigate to="/login" replace />
  if (user.role !== role) {
    return <Navigate to={user.role === 'supervisor' ? '/supervisor' : '/field'} replace />
  }
  return <>{children}</>
}

export default function App() {
  const { user } = useAuth()

  return (
    <>
      <OfflineIndicator />
      <Routes>
        <Route path="/login" element={<Login />} />

        {/* Field tech routes */}
        <Route
          path="/field"
          element={
            <RequireRole role="tech">
              <FieldDashboard />
            </RequireRole>
          }
        />
        <Route
          path="/field/new"
          element={
            <RequireRole role="tech">
              <NewTicket />
            </RequireRole>
          }
        />
        <Route
          path="/field/ticket/:ticketId"
          element={
            <RequireRole role="tech">
              <TicketDetail />
            </RequireRole>
          }
        />
        <Route
          path="/field/ticket/:ticketId/wait"
          element={
            <RequireRole role="tech">
              <EscalationWait />
            </RequireRole>
          }
        />

        {/* Supervisor routes */}
        <Route
          path="/supervisor"
          element={
            <RequireRole role="supervisor">
              <SupervisorDashboard />
            </RequireRole>
          }
        />
        <Route
          path="/supervisor/escalations"
          element={
            <RequireRole role="supervisor">
              <EscalationQueue />
            </RequireRole>
          }
        />
        <Route
          path="/supervisor/audit"
          element={
            <RequireRole role="supervisor">
              <AuditLog />
            </RequireRole>
          }
        />
        <Route
          path="/supervisor/live"
          element={
            <RequireRole role="supervisor">
              <LiveOpsTheater />
            </RequireRole>
          }
        />

        {/* Root redirect */}
        <Route
          path="/"
          element={
            user ? (
              <Navigate
                to={user.role === 'supervisor' ? '/supervisor' : '/field'}
                replace
              />
            ) : (
              <Navigate to="/login" replace />
            )
          }
        />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  )
}
