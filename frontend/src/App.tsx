import { lazy, Suspense, type ReactNode } from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import { useAuth } from './context/AuthContext'
import { OfflineIndicator } from './components/OfflineIndicator'
import { ErrorBoundary } from './components/ErrorBoundary'

// Lazy-loaded public site
const PublicLayout = lazy(() => import('./components/public/PublicLayout').then(m => ({ default: m.PublicLayout })))
const Home = lazy(() => import('./pages/public/Home'))
const About = lazy(() => import('./pages/public/About'))
const Services = lazy(() => import('./pages/public/Services'))
const Projects = lazy(() => import('./pages/public/Projects'))
const SingleProject = lazy(() => import('./pages/public/SingleProject'))
const Contact = lazy(() => import('./pages/public/Contact'))
const NotFound = lazy(() => import('./pages/public/NotFound'))

// Auth
const Login = lazy(() => import('./pages/Login'))

// Lazy-loaded app pages
const FieldDashboard = lazy(() => import('./pages/field/Dashboard'))
const NewTicket = lazy(() => import('./pages/field/NewTicket'))
const TicketDetail = lazy(() => import('./pages/field/TicketDetail'))
const EscalationWait = lazy(() => import('./pages/field/EscalationWait'))
const SupervisorDashboard = lazy(() => import('./pages/backoffice/SupervisorDashboard'))
const SupervisorAnalytics = lazy(() => import('./pages/backoffice/SupervisorAnalytics'))
const EscalationQueue = lazy(() => import('./pages/backoffice/EscalationQueue'))
const AuditLog = lazy(() => import('./pages/backoffice/AuditLog'))
const LiveOpsTheater = lazy(() => import('./pages/backoffice/LiveOpsTheater'))

function PageLoader() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-background">
      <div className="flex flex-col items-center gap-3">
        <div className="w-10 h-10 bg-primary rounded-sm flex items-center justify-center animate-pulse">
          <span className="text-primary-foreground font-black text-xl leading-none">C</span>
        </div>
        <p className="text-sm text-muted-foreground">Loading...</p>
      </div>
    </div>
  )
}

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
  return (
    <>
      <OfflineIndicator />
      <Suspense fallback={<PageLoader />}>
        <Routes>
          {/* ── Public marketing site ── */}
          <Route element={<PublicLayout />}>
            <Route index element={<Home />} />
            <Route path="about" element={<About />} />
            <Route path="services" element={<Services />} />
            <Route path="projects" element={<Projects />} />
            <Route path="projects/:slug" element={<SingleProject />} />
            <Route path="contact" element={<Contact />} />
          </Route>

          {/* ── Auth ── */}
          <Route path="/login" element={<Login />} />

          {/* ── Field tech routes ── */}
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

          {/* ── Supervisor routes ── */}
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
            path="/supervisor/analytics"
            element={
              <RequireRole role="supervisor">
                <ErrorBoundary fallbackTitle="Analytics failed to load">
                  <SupervisorAnalytics />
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
          <Route
            path="/supervisor/ticket/:ticketId"
            element={
              <RequireRole role="supervisor">
                <ErrorBoundary fallbackTitle="Ticket details failed to load">
                  <TicketDetail />
                </ErrorBoundary>
              </RequireRole>
            }
          />

          {/* ── 404 ── */}
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
    </>
  )
}
