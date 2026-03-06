import { useEffect, useState, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ListChecks, FileText, Activity, Bell, TrendingUp,
  CheckCircle, Clock3, Gauge, ShieldAlert, RefreshCw, LayoutDashboard, User, Trophy, Timer, BarChart3, Brain, Download,
  ChevronDown, ChevronUp,
} from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { useWebSocket } from '../../hooks/useWebSocket'
import {
  fetchKPIs, fetchPendingApprovals, fetchTickets, fetchAnalyticsOverview,
  fetchEscalationHotspots, fetchAgentPerformance, fetchApprovalSla, fetchTechLeaderboard,
} from '../../services/dataService'
import type {
  KPIs, PendingApprovalView, ServiceTicket, TicketStatus, TechLeaderboardResponse,
  WsMessage, WsEscalationMsg, AnalyticsOverviewResponse,
  EscalationHotspotsResponse, AgentPerformanceResponse, ApprovalSlaResponse, WsWorkflowEventMsg,
} from '../../types'
import { FaultPriorityBadge } from '../../components/FaultPriorityBadge'
import { StatusBadge } from '../../components/StatusBadge'
import { AppShell } from '@/components/layout/AppShell'
import { TopBar } from '@/components/layout/TopBar'
import { BottomNav } from '@/components/layout/BottomNav'
import { PageContainer } from '@/components/layout/PageContainer'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { Separator } from '@/components/ui/separator'
import { useTheme } from '../../hooks/useTheme'
import { useOnlineStatus } from '../../hooks/useOnlineStatus'
import { useBackendStatus } from '../../hooks/useBackendStatus'
import { cn } from '@/lib/utils'
import { SkeletonKPI } from '@/components/Skeleton'
import { BACKEND_BASE_URL } from '@/lib/backendUrl'
import {
  MOCK_CSAT,
  MOCK_UTILIZATION_PCT,
  MOCK_COST_SAVINGS_USD,
  MOCK_PREDICTIVE_ALERTS,
  MOCK_AI_SUMMARY,
  MOCK_MTTR_HOURS,
  MOCK_TECH_LEADERBOARD,
  MOCK_INVENTORY,
} from '@/lib/mockDemoData'

const SUPERVISOR_NAV = [
  { to: '/supervisor', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/supervisor/escalations', label: 'Approvals', icon: ListChecks },
  { to: '/supervisor/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/supervisor/audit', label: 'Audit Log', icon: FileText },
  { to: '/supervisor/live', label: 'Live Ops', icon: Activity },
]

const LIFECYCLE_STAGES: Array<{ status: TicketStatus; label: string }> = [
  { status: 'DRAFT', label: 'Filed' },
  { status: 'COLLECTING_EVIDENCE', label: 'Collecting' },
  { status: 'TRIAGING', label: 'AI Triage' },
  { status: 'PENDING_APPROVAL', label: 'Pending' },
  { status: 'APPROVED', label: 'Approved' },
  { status: 'IN_PROGRESS', label: 'In Progress' },
  { status: 'RESOLVED', label: 'Resolved' },
]

function ticketFreshness(t: ServiceTicket) { return new Date(t.updated_at ?? t.created_at).getTime() }

function Sparkline({ values, colorClass }: { values: number[]; colorClass: string }) {
  if (!values.length) return <div className="h-10 rounded bg-muted" />
  const w = 240, h = 48
  const min = Math.min(...values), max = Math.max(...values), range = max - min || 1
  const points = values.map((v, i) => `${(i / Math.max(1, values.length - 1)) * w},${h - ((v - min) / range) * h}`).join(' ')
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className={cn('h-10 w-full', colorClass)} preserveAspectRatio="none" aria-hidden="true">
      <polyline fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" points={points} />
    </svg>
  )
}

export default function SupervisorDashboard() {
  const { user, logout } = useAuth()
  const { isDark, toggle: toggleTheme } = useTheme()
  const navigate = useNavigate()
  const isOnline = useOnlineStatus()
  const backendStatus = useBackendStatus()

  const [kpis, setKpis] = useState<KPIs | null>(null)
  const [pending, setPending] = useState<PendingApprovalView[]>([])
  const [tickets, setTickets] = useState<ServiceTicket[]>([])
  const [overview, setOverview] = useState<AnalyticsOverviewResponse | null>(null)
  const [hotspots, setHotspots] = useState<EscalationHotspotsResponse | null>(null)
  const [agentPerf, setAgentPerf] = useState<AgentPerformanceResponse | null>(null)
  const [sla, setSla] = useState<ApprovalSlaResponse | null>(null)
  const [techLeaderboard, setTechLeaderboard] = useState<TechLeaderboardResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [backendWaking, setBackendWaking] = useState(false)
  const [liveAlerts, setLiveAlerts] = useState<WsEscalationMsg[]>([])
  const [liveEventCount, setLiveEventCount] = useState(0)
  const [notificationCount, setNotificationCount] = useState(0)
  const [recentTicketsExpanded, setRecentTicketsExpanded] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    const wakingTimer = setTimeout(() => setBackendWaking(true), 5000)
    await Promise.allSettled([
      fetchKPIs().then(setKpis).catch(() => null),
      fetchPendingApprovals().then(setPending).catch(() => null),
      fetchTickets({ limit: 50 }).then(setTickets).catch(() => null),
      fetchAnalyticsOverview().then(setOverview).catch(() => null),
      fetchEscalationHotspots().then(setHotspots).catch(() => null),
      fetchAgentPerformance().then(setAgentPerf).catch(() => null),
      fetchApprovalSla().then(setSla).catch(() => null),
      fetchTechLeaderboard().then(setTechLeaderboard).catch(() => null),
    ])
    clearTimeout(wakingTimer)
    setBackendWaking(false)
    setLoading(false)
  }, [])

  useEffect(() => { void load() }, [load])

  useWebSocket('supervisor', (msg: WsMessage) => {
    if (msg.type === 'ESCALATION') {
      const esc = msg as WsEscalationMsg
      setLiveAlerts(prev => [esc, ...prev].slice(0, 10))
      setNotificationCount(n => n + 1)
    }
    if (msg.type === 'WORKFLOW_EVENT') {
      const wf = msg as WsWorkflowEventMsg
      if (wf.event.event_type === 'TICKET_CREATED' || wf.event.event_type === 'STATUS_CHANGED') {
        setLiveEventCount(n => n + 1)
      }
    }
  })

  const recentTickets = [...tickets].sort((a, b) => ticketFreshness(b) - ticketFreshness(a))
  const INITIAL_RECENT_TICKETS = 3
  const visibleRecentTickets = recentTicketsExpanded ? recentTickets : recentTickets.slice(0, INITIAL_RECENT_TICKETS)
  const hasMoreRecent = recentTickets.length > INITIAL_RECENT_TICKETS
  const hiddenRecentCount = recentTickets.length - INITIAL_RECENT_TICKETS
  const highRiskCount = tickets.filter(t => {
    try {
      const e = JSON.parse(t.evidence_json || '{}') as Record<string, unknown>
      return e.risk_level === 'high'
    } catch { return false }
  }).length

  const statusDistribution = LIFECYCLE_STAGES.map(s => ({
    ...s, count: tickets.filter(t => t.status === s.status).length,
  }))

  const now = new Date()
  const todayKey = now.toISOString().slice(0, 10)
  const createdToday = tickets.filter(t => t.created_at.slice(0, 10) === todayKey).length
  const resolvedToday = tickets.filter(t => t.status === 'RESOLVED' && (t.updated_at ?? t.created_at).slice(0, 10) === todayKey).length
  const escalationRate = tickets.length > 0 ? Math.round((pending.length / tickets.length) * 100) : 0

  return (
    <AppShell>
      <TopBar
        variant="supervisor"
        userName={user?.name ?? 'Supervisor'}
        onLogout={() => { logout(); navigate('/login') }}
        onThemeToggle={toggleTheme}
        isDarkMode={isDark}
        isOnline={isOnline}
        notificationCount={notificationCount}
      />

      <PageContainer hasBottomNav className="space-y-5 animate-content-reveal">
        {backendStatus === 'offline' && (
          <Alert className="border-amber-400 bg-amber-50 text-amber-900 dark:border-amber-600 dark:bg-amber-950 dark:text-amber-200">
            <AlertDescription className="text-sm">
              <span className="font-semibold">Local backend is not running.</span> Start the backend server at{' '}
              <code className="bg-amber-100 dark:bg-amber-900 px-1 rounded text-xs font-mono">http://localhost:8000</code>{' '}
              to enable approvals, AI analysis, and live ops.
            </AlertDescription>
          </Alert>
        )}
        {/* Greeting + Refresh */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold tracking-tight">
              {new Date().getHours() < 12 ? 'Good morning' : new Date().getHours() < 17 ? 'Good afternoon' : 'Good evening'}, {user?.name?.split(' ')[0] ?? 'Supervisor'}
            </h1>
            <p className="text-sm text-muted-foreground mt-0.5">
              {pending.length} pending approval{pending.length !== 1 ? 's' : ''} &middot; {tickets.filter(t => t.status !== 'RESOLVED').length} active tickets
              {(() => {
                const lowCount = Object.values(MOCK_INVENTORY).filter(v => v.status === 'low_stock').length
                const outCount = Object.values(MOCK_INVENTORY).filter(v => v.status === 'out_of_stock').length
                if (lowCount === 0 && outCount === 0) return null
                return (
                  <span className="ml-1">
                    &middot;{' '}
                    <button
                      type="button"
                      onClick={() => navigate('/supervisor/analytics')}
                      className="underline hover:no-underline cursor-pointer text-amber-600 dark:text-amber-400"
                    >
                      {lowCount > 0 && `${lowCount} parts low stock`}
                      {lowCount > 0 && outCount > 0 && ', '}
                      {outCount > 0 && `${outCount} out of stock`}
                    </button>
                  </span>
                )
              })()}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => window.open(`${BACKEND_BASE_URL || 'http://localhost:8000'}/logs/export`, '_blank')}
              className="gap-1.5 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Export CSV
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={load}
              aria-label="Refresh dashboard"
              className="gap-1.5 cursor-pointer"
            >
              <RefreshCw className={cn('h-3.5 w-3.5', loading && 'animate-spin')} aria-hidden="true" />
              Refresh
            </Button>
          </div>
        </div>

        {/* Live alerts */}
        {liveAlerts.length > 0 && (
          <Alert variant="destructive">
            <Bell className="h-4 w-4" />
            <AlertDescription>
              <span className="font-semibold">{liveAlerts.length} new escalation{liveAlerts.length > 1 ? 's' : ''} received.</span>{' '}
              <button onClick={() => navigate('/supervisor/escalations')} className="underline hover:no-underline cursor-pointer">Review now</button>
            </AlertDescription>
          </Alert>
        )}

        {/* Pending Approvals — review problems first */}
        {pending.length > 0 && (
          <Card className="border-amber-300 dark:border-amber-700 bg-amber-50/50 dark:bg-amber-950/30">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-semibold flex items-center gap-2">
                  <ListChecks className="h-4 w-4 text-amber-600" aria-hidden="true" />
                  Review Pending Approvals
                  <Badge className="bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200 border border-amber-300 dark:border-amber-700">
                    {pending.length}
                  </Badge>
                </CardTitle>
                <Button size="sm" onClick={() => navigate('/supervisor/escalations')} className="gap-1.5 h-8">
                  <ListChecks className="h-3.5 w-3.5" aria-hidden="true" />
                  Review All
                </Button>
              </div>
              <p className="text-xs text-muted-foreground font-normal mt-1">
                Tickets escalated for supervisor approval — approve, deny, or request more info.
              </p>
            </CardHeader>
            <CardContent className="pt-0 space-y-2">
              {pending.slice(0, 3).map(p => (
                <button
                  key={p.log.id}
                  onClick={() => navigate('/supervisor/escalations')}
                  className={cn(
                    'w-full text-left rounded-md border border-amber-200 dark:border-amber-800 bg-white/50 dark:bg-amber-950/20 p-3 transition-colors',
                    'hover:border-amber-400 hover:bg-amber-50 dark:hover:border-amber-700 dark:hover:bg-amber-950/50',
                    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 cursor-pointer'
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-mono text-muted-foreground">{p.ticket?.ticket_id ?? p.log.ticket_id}</p>
                      <p className="text-sm font-medium line-clamp-1 mt-0.5">{p.ticket?.issue_text ?? '(no description)'}</p>
                      {p.ticket?.assigned_tech && (
                        <p className="text-xs text-muted-foreground mt-0.5 flex items-center gap-1">
                          <User className="h-3 w-3" aria-hidden="true" />
                          Submitted by <span className="font-medium text-foreground">{p.ticket.assigned_tech}</span>
                        </p>
                      )}
                    </div>
                    <FaultPriorityBadge riskLevel={(p.triage?.risk_level ?? 'unknown') as import('../../types').RiskLevel} size="sm" />
                  </div>
                </button>
              ))}
              {pending.length > 3 && (
                <p className="text-xs text-center text-muted-foreground pt-1">
                  +{pending.length - 3} more pending
                </p>
              )}
            </CardContent>
          </Card>
        )}

        {pending.length === 0 && (
          <Card className="border-emerald-200 dark:border-emerald-800 bg-emerald-50/30 dark:bg-emerald-950/20">
            <CardContent className="py-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <CheckCircle className="h-5 w-5 text-emerald-600" aria-hidden="true" />
                <div>
                  <p className="text-sm font-semibold">No pending approvals</p>
                  <p className="text-xs text-muted-foreground">All escalated tickets have been reviewed.</p>
                </div>
              </div>
              <Button variant="outline" size="sm" onClick={() => navigate('/supervisor/escalations')} className="gap-1.5 shrink-0 cursor-pointer">
                <ListChecks className="h-3.5 w-3.5" aria-hidden="true" />
                View queue
              </Button>
            </CardContent>
          </Card>
        )}

        {/* KPI Cards */}
        {loading ? (
          <SkeletonKPI count={5} />
        ) : (
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
          {[
            { label: 'Pending Approval', value: pending.length, icon: ShieldAlert, trend: `${escalationRate}% escalation rate`, colorClass: 'text-amber-600 dark:text-amber-400' },
            { label: 'Total Tickets', value: tickets.length, icon: FileText, trend: `+${createdToday} today`, colorClass: 'text-primary' },
            { label: 'Avg Confidence', value: kpis ? `${kpis.avg_confidence_pct}%` : '--', icon: Gauge, trend: 'AI assessment', colorClass: 'text-sky-600 dark:text-sky-400' },
            { label: 'Resolved Today', value: resolvedToday, icon: CheckCircle, trend: `${kpis?.ftfr_estimate_pct ?? 0}% FTFR`, colorClass: 'text-emerald-600 dark:text-emerald-400' },
            { label: 'MTTR', value: kpis?.avg_resolution_hours != null ? `${kpis.avg_resolution_hours} hrs` : `${MOCK_MTTR_HOURS} hrs`, icon: Timer, trend: 'Avg resolution time', colorClass: 'text-violet-600 dark:text-violet-400' },
          ].map(({ label, value, icon: Icon, trend, colorClass }) => (
            <Card key={label} className="hover:shadow-sm transition-shadow cursor-default">
              <CardHeader className="pb-1 pt-4 px-4">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-xs font-medium text-muted-foreground uppercase tracking-wide">{label}</CardTitle>
                  <Icon className="h-4 w-4 text-muted-foreground/60" aria-hidden="true" />
                </div>
              </CardHeader>
              <CardContent className="pt-0 px-4 pb-4">
                <p className={cn('text-3xl font-bold tabular-nums', colorClass)}>{value}</p>
                <p className="text-xs text-muted-foreground mt-1">{trend}</p>
              </CardContent>
            </Card>
          ))}
        </div>
        )}

        {/* Intelligence Panel */}
        <Card className="bg-slate-950 text-white border-0 shadow-xl overflow-hidden relative">
          <div className="absolute inset-0 bg-gradient-to-br from-sky-500/5 via-transparent to-violet-500/5" />
          <CardHeader className="pb-3 relative z-10">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[11px] uppercase tracking-wider text-slate-400">Operations Intelligence</p>
                <CardTitle className="text-lg text-white">Service Command Center</CardTitle>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4 relative z-10">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              {[
                { label: 'Active Tickets', value: tickets.filter(t => t.status !== 'RESOLVED').length, colorClass: 'text-sky-300' },
                { label: 'High Risk', value: highRiskCount, colorClass: 'text-rose-300' },
                { label: 'Resolved', value: `${kpis?.resolved_tickets ?? 0}`, colorClass: 'text-amber-300' },
                { label: 'Live Events', value: liveEventCount, colorClass: 'text-emerald-300' },
              ].map(({ label, value, colorClass }) => (
                <div key={label} className="rounded-lg border border-white/10 bg-white/5 p-3">
                  <p className="text-[11px] text-slate-400 uppercase tracking-wide">{label}</p>
                  <p className={cn('text-2xl font-bold tabular-nums mt-1', colorClass)}>{value}</p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Tech Leaderboard */}
        {loading ? null : (() => {
          const submitted = techLeaderboard?.submitted?.length ? techLeaderboard.submitted : MOCK_TECH_LEADERBOARD.submitted
          const resolved = techLeaderboard?.resolved?.length ? techLeaderboard.resolved : MOCK_TECH_LEADERBOARD.resolved
          return (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-semibold uppercase tracking-wide flex items-center gap-2">
                  <Trophy className="h-4 w-4" aria-hidden="true" />
                  Tech Leaderboard
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">Top Submitters</p>
                    <ul className="space-y-1.5">
                      {submitted.slice(0, 5).map((row, i) => (
                        <li key={`${row.tech_name}-${i}`} className="flex items-center justify-between text-sm">
                          <span className="flex items-center gap-2">
                            <span className="text-muted-foreground tabular-nums w-5">{i + 1}.</span>
                            {row.tech_name}
                          </span>
                          <span className="font-semibold tabular-nums">{row.count}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">Top Resolvers</p>
                    <ul className="space-y-1.5">
                      {resolved.slice(0, 5).map((row, i) => (
                        <li key={`${row.tech_name}-${i}`} className="flex items-center justify-between text-sm">
                          <span className="flex items-center gap-2">
                            <span className="text-muted-foreground tabular-nums w-5">{i + 1}.</span>
                            {row.tech_name}
                          </span>
                          <span className="font-semibold tabular-nums">{row.count}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </CardContent>
            </Card>
          )
        })()}

        {/* Mock KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <Card className="hover:shadow-sm transition-shadow cursor-default">
            <CardHeader className="pb-1 pt-4 px-4">
              <CardTitle className="text-xs font-medium text-muted-foreground uppercase tracking-wide">CSAT</CardTitle>
            </CardHeader>
            <CardContent className="pt-0 px-4 pb-4">
              <p className="text-3xl font-bold tabular-nums text-amber-600 dark:text-amber-400">{MOCK_CSAT} / 5</p>
              <p className="text-xs text-muted-foreground mt-1">Customer Satisfaction</p>
            </CardContent>
          </Card>
          <Card className="hover:shadow-sm transition-shadow cursor-default">
            <CardHeader className="pb-1 pt-4 px-4">
              <CardTitle className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Utilization</CardTitle>
            </CardHeader>
            <CardContent className="pt-0 px-4 pb-4">
              <p className="text-3xl font-bold tabular-nums text-sky-600 dark:text-sky-400">{MOCK_UTILIZATION_PCT}%</p>
              <p className="text-xs text-muted-foreground mt-1">Technician Utilization</p>
            </CardContent>
          </Card>
          <Card className="hover:shadow-sm transition-shadow cursor-default">
            <CardHeader className="pb-1 pt-4 px-4">
              <CardTitle className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Cost Savings</CardTitle>
            </CardHeader>
            <CardContent className="pt-0 px-4 pb-4">
              <p className="text-3xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">${MOCK_COST_SAVINGS_USD.toLocaleString()}</p>
              <p className="text-xs text-muted-foreground mt-1">AI Parts Savings (7d)</p>
            </CardContent>
          </Card>
          <Card className="hover:shadow-sm transition-shadow cursor-default">
            <CardHeader className="pb-1 pt-4 px-4">
              <CardTitle className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Predictive</CardTitle>
            </CardHeader>
            <CardContent className="pt-0 px-4 pb-4">
              <p className="text-3xl font-bold tabular-nums text-rose-600 dark:text-rose-400">{MOCK_PREDICTIVE_ALERTS}</p>
              <p className="text-xs text-muted-foreground mt-1">Engines Need Service (7d)</p>
            </CardContent>
          </Card>
        </div>

        {/* AI Summary Card */}
        <Card className="border-primary/20 bg-gradient-to-br from-primary/5 to-background">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <Brain className="h-4 w-4 text-primary" aria-hidden="true" />
              AI Summary
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            <p className="text-sm text-muted-foreground">{MOCK_AI_SUMMARY}</p>
          </CardContent>
        </Card>

        <div className="grid grid-cols-1 lg:grid-cols-[1fr_1.6fr] gap-5">
          {/* Status Distribution */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-semibold uppercase tracking-wide flex items-center gap-2">
                <TrendingUp className="h-4 w-4" aria-hidden="true" />
                Workflow Distribution
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {statusDistribution.map(({ status, label, count }) => {
                const pct = tickets.length > 0 ? Math.round((count / tickets.length) * 100) : 0
                return (
                  <div key={status}>
                    <div className="flex items-center justify-between text-xs text-muted-foreground mb-1">
                      <span>{label}</span>
                      <span className="tabular-nums font-medium">{count} ({pct}%)</span>
                    </div>
                    <Progress value={pct} className="h-1.5" />
                  </div>
                )
              })}

              <Separator />
              <div className="grid grid-cols-3 gap-2">
                {[
                  { label: 'Created', value: createdToday, colorClass: 'text-sky-600 dark:text-sky-400' },
                  { label: 'Resolved', value: resolvedToday, colorClass: 'text-emerald-600 dark:text-emerald-400' },
                  { label: 'Escalation%', value: `${escalationRate}%`, colorClass: 'text-amber-600 dark:text-amber-400' },
                ].map(({ label, value, colorClass }) => (
                  <div key={label} className="text-center">
                    <p className={cn('text-xl font-bold tabular-nums', colorClass)}>{value}</p>
                    <p className="text-[10px] text-muted-foreground">{label}</p>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Recent Tickets */}
          <section>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Recent Tickets</h2>
              <Button variant="ghost" size="sm" onClick={() => navigate('/supervisor/escalations')} className="text-xs gap-1 cursor-pointer">
                <ListChecks className="h-3.5 w-3.5" aria-hidden="true" />
                View Queue
              </Button>
            </div>
            <div className="space-y-2">
              {recentTickets.length === 0 && !loading && (
                <Card>
                  <CardContent className="py-8 text-center">
                    <CheckCircle className="h-8 w-8 mx-auto text-muted-foreground/30 mb-2" aria-hidden="true" />
                    <p className="text-sm text-muted-foreground">No tickets yet</p>
                  </CardContent>
                </Card>
              )}
              {visibleRecentTickets.map(t => (
                <button
                  key={t.ticket_id}
                  onClick={() => navigate(`/supervisor/ticket/${t.ticket_id}`)}
                  className={cn(
                    'w-full text-left rounded-lg border bg-card p-3.5 transition-all cursor-pointer',
                    'hover:shadow-md hover:-translate-y-0.5',
                    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1',
                    t.priority === 'high'
                      ? 'border-l-[3px] border-l-destructive'
                      : t.priority === 'medium'
                      ? 'border-l-[3px] border-l-amber-400'
                      : 'border-l-[3px] border-l-emerald-400'
                  )}
                  aria-label={`Ticket ${t.ticket_id}`}
                >
                  <div className="flex items-start justify-between gap-2 mb-1.5">
                    <span className="text-[10px] font-mono text-muted-foreground truncate">{t.ticket_id}</span>
                    <StatusBadge status={t.status} />
                  </div>
                  <p className="text-sm font-medium line-clamp-1 mb-2">{t.issue_text}</p>
                  {t.assigned_tech && (
                    <p className="text-xs text-muted-foreground mb-1.5 flex items-center gap-1">
                      <User className="h-3 w-3" aria-hidden="true" />
                      Submitted by <span className="font-medium text-foreground">{t.assigned_tech}</span>
                    </p>
                  )}
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span className="flex items-center gap-1">
                      <Clock3 className="h-3 w-3" aria-hidden="true" />
                      {new Date(t.created_at).toLocaleDateString()}
                    </span>
                    <Badge
                      variant="outline"
                      className={cn(
                        'text-[10px] font-semibold uppercase',
                        t.priority === 'high'
                          ? 'border-destructive/40 bg-destructive/10 text-destructive'
                          : t.priority === 'medium'
                          ? 'border-amber-300 bg-amber-50 text-amber-700 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-300'
                          : 'border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                      )}
                    >
                      {t.priority}
                    </Badge>
                  </div>
                </button>
              ))}
              {hasMoreRecent && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setRecentTicketsExpanded(prev => !prev)}
                  className="w-full mt-2 gap-1.5 text-muted-foreground cursor-pointer"
                  aria-expanded={recentTicketsExpanded}
                >
                  {recentTicketsExpanded ? (
                    <>
                      <ChevronUp className="h-4 w-4" aria-hidden="true" />
                      Show less
                    </>
                  ) : (
                    <>
                      <ChevronDown className="h-4 w-4" aria-hidden="true" />
                      Show {hiddenRecentCount} more ticket{hiddenRecentCount !== 1 ? 's' : ''}
                    </>
                  )}
                </Button>
              )}
            </div>
          </section>
        </div>

        {/* Agent performance preview */}
        {agentPerf && agentPerf.agents.length > 0 && (
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-semibold uppercase tracking-wide flex items-center gap-2">
                <Activity className="h-4 w-4" aria-hidden="true" />
                Agent Performance
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {agentPerf.agents.map(agent => (
                  <div key={agent.agent_name} className="rounded-md border p-3">
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{agent.agent_name}</p>
                    <p className="text-xl font-bold tabular-nums mt-1">{agent.runs}</p>
                    <div className="flex items-center justify-between mt-2 text-xs text-muted-foreground">
                      <span>{agent.p50_duration_ms != null ? `${Math.round(agent.p50_duration_ms)}ms p50` : '—'}</span>
                      <span className="text-muted-foreground">
                        {agent.p95_duration_ms != null ? `${Math.round(agent.p95_duration_ms)}ms p95` : '—'}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}
      </PageContainer>

      <BottomNav items={SUPERVISOR_NAV} />
    </AppShell>
  )
}
