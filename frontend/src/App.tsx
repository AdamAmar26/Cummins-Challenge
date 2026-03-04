import type { ReactNode } from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import { useAuth } from './context/AuthContext'
import { OfflineIndicator } from './components/OfflineIndicator'
import { ErrorBoundary } from './components/ErrorBoundary'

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
              <ErrorBoundary fallbackTitle="Dashboard failed to load">
                <FieldDashboard />
              </ErrorBoundary>
            </RequireRole>
          }
        />
        <Route
          path="/field/new"
          element={
            <RequireRole role="tech">
              <ErrorBoundary fallbackTitle="Ticket form failed to load">
                <NewTicket />
              </ErrorBoundary>
            </RequireRole>
          }
        />
        <Route
          path="/field/ticket/:ticketId"
          element={
            <RequireRole role="tech">
              <ErrorBoundary fallbackTitle="Ticket details failed to load">
                <TicketDetail />
              </ErrorBoundary>
            </RequireRole>
          }
        />
        <Route
          path="/field/ticket/:ticketId/wait"
          element={
            <RequireRole role="tech">
              <ErrorBoundary fallbackTitle="Escalation status failed to load">
                <EscalationWait />
              </ErrorBoundary>
            </RequireRole>
          }
        />

        {/* Supervisor routes */}
        <Route
          path="/supervisor"
          element={
            <RequireRole role="supervisor">
              <ErrorBoundary fallbackTitle="Supervisor dashboard failed to load">
                <SupervisorDashboard />
              </ErrorBoundary>
            </RequireRole>
          }
        />
        <Route
          path="/supervisor/escalations"
          element={
            <RequireRole role="supervisor">
              <ErrorBoundary fallbackTitle="Escalation queue failed to load">
                <EscalationQueue />
              </ErrorBoundary>
            </RequireRole>
          }
        />
        <Route
          path="/supervisor/audit"
          element={
            <RequireRole role="supervisor">
              <ErrorBoundary fallbackTitle="Audit log failed to load">
                <AuditLog />
              </ErrorBoundary>
            </RequireRole>
          }
        />
        <Route
          path="/supervisor/live"
          element={
            <RequireRole role="supervisor">
              <ErrorBoundary fallbackTitle="Live operations failed to load">
                <LiveOpsTheater />
              </ErrorBoundary>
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
