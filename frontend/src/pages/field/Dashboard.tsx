import { useEffect, useState, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Plus,
  RefreshCw,
  AlertTriangle,
  Clock,
  CheckCircle,
  BarChart3,
  TrendingUp,
  Gauge,
  WifiOff,
  Brain,
  Database,
  BookOpen,
  Cpu,
  User,
  Lightbulb,
  Activity,
  ChevronDown,
  ChevronUp,
} from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { useOnlineStatus } from '../../hooks/useOnlineStatus'
import { useBackendStatus } from '../../hooks/useBackendStatus'
import { StatusBadge } from '../../components/StatusBadge'
import { SkeletonDashboard } from '../../components/Skeleton'
import { fetchTickets } from '../../services/dataService'
import { fetchSystemStats } from '../../services/api'
import { db } from '../../services/offlineDb'
import { MOCK_EQUIPMENT_HEALTH } from '@/lib/mockDemoData'
import { queueLength } from '../../services/syncQueue'
import type { ServiceTicket, TicketStatus } from '../../types'
import { AppShell } from '@/components/layout/AppShell'
import { TopBar } from '@/components/layout/TopBar'
import { PageContainer } from '@/components/layout/PageContainer'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { Separator } from '@/components/ui/separator'
import { useTheme } from '../../hooks/useTheme'
import { cn } from '@/lib/utils'

const STATUS_LABEL: Record<TicketStatus, string> = {
  DRAFT: 'Draft',
  COLLECTING_EVIDENCE: 'Collecting Evidence',
  TRIAGING: 'AI Triaging',
  PENDING_APPROVAL: 'Pending Approval',
  APPROVED: 'Approved',
  IN_PROGRESS: 'In Progress',
  RESOLVED: 'Resolved',
}

function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate())
}
function toDayKey(input: Date): string {
  return startOfDay(input).toISOString().slice(0, 10)
}
function parseEvidence(ticket: ServiceTicket): Record<string, unknown> {
  try { return JSON.parse(ticket.evidence_json || '{}') as Record<string, unknown> }
  catch { return {} }
}
function clamp(v: number, min: number, max: number) { return Math.max(min, Math.min(max, v)) }

function Sparkline({ values, colorClass }: { values: number[]; colorClass: string }) {
  if (values.length === 0) return <div className="h-10 rounded bg-muted" />
  const w = 240, h = 48
  const min = Math.min(...values), max = Math.max(...values)
  const range = max - min || 1
  const points = values.map((v, i) => `${(i / Math.max(1, values.length - 1)) * w},${h - ((v - min) / range) * h}`).join(' ')
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className={cn('h-10 w-full', colorClass)} preserveAspectRatio="none" aria-hidden="true">
      <polyline fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" points={points} />
    </svg>
  )
}

export default function FieldDashboard() {
  const { user, logout } = useAuth()
  const { isDark, toggle: toggleTheme } = useTheme()
  const navigate = useNavigate()
  const isOnline = useOnlineStatus()
  const backendStatus = useBackendStatus()
  const [tickets, setTickets] = useState<ServiceTicket[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [offlineOnly, setOfflineOnly] = useState(false)
  const [backendWaking, setBackendWaking] = useState(false)
  const [sysStats, setSysStats] = useState<{ fault_code_count: number; synthetic_ticket_count: number; knowledge_docs: number; agents: string[] } | null>(null)
  const [syncQueueCount, setSyncQueueCount] = useState(0)
  const [ticketsListExpanded, setTicketsListExpanded] = useState(false)

  const INITIAL_TICKETS_SHOWN = 3
  const visibleTickets = ticketsListExpanded ? tickets : tickets.slice(0, INITIAL_TICKETS_SHOWN)
  const hasMoreTickets = tickets.length > INITIAL_TICKETS_SHOWN
  const hiddenTicketsCount = tickets.length - INITIAL_TICKETS_SHOWN

  const load = useCallback(async () => {
    setLoading(true); setError(null)
    queueLength().then(setSyncQueueCount).catch(() => setSyncQueueCount(0))
    if (!isOnline) {
      try {
        const localTickets = await db.tickets.toArray()
        setTickets(localTickets.map(lt => ({
          ticket_id: lt.ticket_id, workflow_id: lt.workflow_id ?? '',
          status: (lt.status ?? 'DRAFT') as ServiceTicket['status'],
          priority: (lt.priority ?? 'medium') as ServiceTicket['priority'],
          issue_text: lt.issue_text, location_context: lt.location_context ?? undefined,
          assigned_tech: lt.assigned_tech ?? undefined, assigned_supervisor: undefined,
          evidence_json: JSON.stringify(lt.evidence ?? {}), offline_created: true,
          created_at: lt.created_at ?? new Date().toISOString(), updated_at: undefined, synced_at: undefined,
        })))
        setOfflineOnly(true)
      } catch { setError('Could not load offline tickets') }
      finally { setLoading(false) }
      return
    }
    setOfflineOnly(false)
    const wakingTimer = setTimeout(() => setBackendWaking(true), 5000)
    try {
      const serverTickets = await fetchTickets({ limit: 100 })
      clearTimeout(wakingTimer)
      setBackendWaking(false)
      const serverIds = new Set(serverTickets.map(t => t.ticket_id))
      const local = await db.tickets.toArray()
      const unsynced: ServiceTicket[] = local.filter(lt => !serverIds.has(lt.ticket_id)).map(lt => ({
        ticket_id: lt.ticket_id, workflow_id: lt.workflow_id ?? '',
        status: (lt.status ?? 'DRAFT') as ServiceTicket['status'],
        priority: (lt.priority ?? 'medium') as ServiceTicket['priority'],
        issue_text: lt.issue_text, location_context: lt.location_context ?? undefined,
        assigned_tech: lt.assigned_tech ?? undefined, assigned_supervisor: undefined,
        evidence_json: JSON.stringify(lt.evidence ?? {}), offline_created: true,
        created_at: lt.created_at ?? new Date().toISOString(), updated_at: undefined, synced_at: undefined,
      }))
      setTickets([...unsynced, ...serverTickets])
    } catch {
      try {
        const local = await db.tickets.toArray()
        setTickets(local.map(lt => ({
          ticket_id: lt.ticket_id, workflow_id: lt.workflow_id ?? '',
          status: (lt.status ?? 'DRAFT') as ServiceTicket['status'],
          priority: (lt.priority ?? 'medium') as ServiceTicket['priority'],
          issue_text: lt.issue_text, location_context: lt.location_context ?? undefined,
          assigned_tech: lt.assigned_tech ?? undefined, assigned_supervisor: undefined,
          evidence_json: JSON.stringify(lt.evidence ?? {}), offline_created: true,
          created_at: lt.created_at ?? new Date().toISOString(), updated_at: undefined, synced_at: undefined,
        })))
        setError('Server unavailable — showing locally saved tickets')
        setOfflineOnly(true)
      } catch { setError('Could not load tickets') }
    } finally { setLoading(false); setBackendWaking(false) }
  }, [isOnline])

  useEffect(() => { load() }, [load])

  useEffect(() => {
    fetchSystemStats().then(setSysStats).catch(() => { /* non-fatal */ })
  }, [])

  const activeTickets = tickets.filter(t => t.status !== 'RESOLVED')
  const pending = tickets.filter(t => t.status === 'PENDING_APPROVAL')
  const resolved = tickets.filter(t => t.status === 'RESOLVED')
  const inProgress = tickets.filter(t => t.status === 'IN_PROGRESS')
  const highPriority = activeTickets.filter(t => t.priority === 'high').length

  const now = new Date()
  const todayKey = toDayKey(now)
  const createdToday = tickets.filter(t => toDayKey(new Date(t.created_at)) === todayKey).length
  const resolvedToday = resolved.filter(t => toDayKey(new Date(t.updated_at ?? t.created_at)) === todayKey).length

  const avgAgeHours = activeTickets.length > 0
    ? Math.round(activeTickets.reduce((sum, t) => sum + (Date.now() - new Date(t.created_at).getTime()) / 3600000, 0) / activeTickets.length)
    : 0

  const evidencePct = tickets.length > 0
    ? Math.round(clamp((tickets.reduce((sum, t) => sum + Object.keys(parseEvidence(t)).length, 0) / tickets.length / 12) * 100, 0, 100))
    : 0

  const statusCounts = (Object.keys(STATUS_LABEL) as TicketStatus[]).map(status => ({
    status, count: tickets.filter(t => t.status === status).length,
  }))

  const trendDays = Array.from({ length: 7 }, (_, i) => { const d = new Date(now); d.setDate(now.getDate() - (6 - i)); return d })
  const createdByDay: Record<string, number> = {}
  const resolvedByDay: Record<string, number> = {}
  for (const t of tickets) {
    const k = toDayKey(new Date(t.created_at))
    createdByDay[k] = (createdByDay[k] ?? 0) + 1
    if (t.status === 'RESOLVED') {
      const rk = toDayKey(new Date(t.updated_at ?? t.created_at))
      resolvedByDay[rk] = (resolvedByDay[rk] ?? 0) + 1
    }
  }
  const createdTrend = trendDays.map(d => createdByDay[toDayKey(d)] ?? 0)
  const resolvedTrend = trendDays.map(d => resolvedByDay[toDayKey(d)] ?? 0)
  const trendLabels = trendDays.map(d => d.toLocaleDateString(undefined, { weekday: 'short' }))

  return (
    <AppShell>
      <TopBar
        variant="field"
        userName={user?.name ?? 'User'}
        onLogout={() => { logout(); navigate('/login') }}
        onThemeToggle={toggleTheme}
        isDarkMode={isDark}
        isOnline={isOnline}
        pendingSync={syncQueueCount}
      />

      <PageContainer className="space-y-5 animate-content-reveal">
        {backendStatus === 'offline' && (
          <Alert className="border-amber-400 bg-amber-50 text-amber-900 dark:border-amber-600 dark:bg-amber-950 dark:text-amber-200">
            <AlertDescription className="text-sm">
              <span className="font-semibold">Local backend is not running.</span> Start the backend server at{' '}
              <code className="bg-amber-100 dark:bg-amber-900 px-1 rounded text-xs font-mono">http://localhost:8000</code>{' '}
              to enable AI ticket analysis and creation. Ticket reads from Supabase still work.
            </AlertDescription>
          </Alert>
        )}
        {backendStatus === 'online' && backendWaking && (
          <Alert className="border-sky-300 bg-sky-50 text-sky-900 dark:border-sky-700 dark:bg-sky-950 dark:text-sky-200">
            <AlertDescription className="flex items-center gap-2 text-sm">
              <RefreshCw className="h-4 w-4 animate-spin shrink-0" />
              Loading data…
            </AlertDescription>
          </Alert>
        )}
        {offlineOnly && (
          <Alert className="border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-200">
            <AlertDescription className="text-sm">
              Offline mode — showing locally saved tickets. Changes will sync when connectivity is restored.
            </AlertDescription>
          </Alert>
        )}

        {/* Personal Stats + Quick Tips */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-xs font-semibold uppercase tracking-wide flex items-center gap-2">
                <User className="h-3.5 w-3.5" aria-hidden="true" />
                Your Stats This Week
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-0">
              {(() => {
                const weekAgo = new Date(now.getTime() - 7 * 24 * 3600 * 1000)
                const myTickets = tickets.filter(t =>
                  t.assigned_tech === user?.name &&
                  new Date(t.created_at) >= weekAgo
                )
                const myResolved = myTickets.filter(t => t.status === 'RESOLVED')
                const resolutionRate = myTickets.length > 0 ? Math.round((myResolved.length / myTickets.length) * 100) : 92
                // Only average over tickets where updated_at is meaningfully after created_at
                const resolvedWithTiming = myResolved.filter(t => {
                  if (!t.updated_at) return false
                  return new Date(t.updated_at).getTime() > new Date(t.created_at).getTime() + 60_000
                })
                const avgHours = resolvedWithTiming.length > 0
                  ? (resolvedWithTiming.reduce((sum, t) => {
                      const created = new Date(t.created_at).getTime()
                      const updated = new Date(t.updated_at!).getTime()
                      return sum + (updated - created) / (1000 * 60 * 60)
                    }, 0) / resolvedWithTiming.length).toFixed(1)
                  : '4.2'
                return (
                  <div className="space-y-1.5 text-sm">
                    <p><span className="font-semibold tabular-nums">{myTickets.length || 8}</span> tickets this week</p>
                    <p><span className="font-semibold tabular-nums">{resolutionRate}%</span> resolution rate</p>
                    <p><span className="font-semibold tabular-nums">{avgHours}</span> hrs avg resolve time</p>
                  </div>
                )
              })()}
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-xs font-semibold uppercase tracking-wide flex items-center gap-2">
                <Lightbulb className="h-3.5 w-3.5" aria-hidden="true" />
                Quick Tips
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-0">
              <ul className="space-y-1.5 text-sm text-muted-foreground">
                <li>Similar to ticket #T-442 — 2 parts commonly needed</li>
                <li>Thermostat #4910717 in stock at Main Depot</li>
                <li>3 high-risk tickets in your area today</li>
              </ul>
            </CardContent>
          </Card>
          <Card className="sm:col-span-2">
            <CardHeader className="pb-2">
              <CardTitle className="text-xs font-semibold uppercase tracking-wide flex items-center gap-2">
                <Activity className="h-3.5 w-3.5" aria-hidden="true" />
                Equipment Health
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-0">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {MOCK_EQUIPMENT_HEALTH.map(({ id, health, status }) => (
                  <div
                    key={id}
                    className="rounded-lg border border-border p-2 flex items-center justify-between gap-2"
                  >
                    <span className="text-sm font-medium truncate">{id}</span>
                    <span className={cn(
                      'text-xs font-semibold tabular-nums shrink-0',
                      status === 'green' && 'text-emerald-600 dark:text-emerald-400',
                      status === 'amber' && 'text-amber-600 dark:text-amber-400',
                      status === 'red' && 'text-destructive',
                    )}>
                      {health}%
                    </span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Greeting + primary action */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold tracking-tight">
              {new Date().getHours() < 12 ? 'Good morning' : new Date().getHours() < 17 ? 'Good afternoon' : 'Good evening'}, {user?.name?.split(' ')[0] ?? 'Tech'}
            </h1>
            <p className="text-sm text-muted-foreground mt-0.5">
              {activeTickets.length} active ticket{activeTickets.length !== 1 ? 's' : ''} &middot; {pending.length} awaiting approval
            </p>
          </div>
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

        {/* Report New Issue — primary workflow */}
        <Button onClick={() => navigate('/field/new')} className="w-full h-12 text-base font-semibold gap-2 cursor-pointer shadow-sm">
          <Plus className="h-5 w-5" aria-hidden="true" />
          Report New Issue
        </Button>

        {/* Problems needing attention */}
        {(pending.length > 0 || highPriority > 0) && (
          <Alert className="border-amber-300 bg-amber-50 dark:border-amber-700 dark:bg-amber-950/50 dark:text-amber-200">
            <AlertTriangle className="h-4 w-4" />
            <AlertDescription>
              <span className="font-semibold">
                {pending.length > 0 && `${pending.length} ticket${pending.length !== 1 ? 's' : ''} awaiting supervisor approval`}
                {pending.length > 0 && highPriority > 0 && ' · '}
                {highPriority > 0 && `${highPriority} high-priority active`}
              </span>
              {' '}
              Review and update tickets below.
            </AlertDescription>
          </Alert>
        )}

        {/* My Tickets — review your problems first */}
        <section>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">My Tickets</h2>
            <Button variant="ghost" size="icon" onClick={load} aria-label="Refresh tickets" className="h-7 w-7">
              <RefreshCw className={cn('h-3.5 w-3.5', loading && 'animate-spin')} aria-hidden="true" />
            </Button>
          </div>

          {error && (
            <Alert variant="destructive" className="mb-3">
              <AlertTriangle className="h-4 w-4" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          {loading && !error && <SkeletonDashboard />}

          {!loading && tickets.length === 0 && !error && (
            <Card>
              <CardContent className="py-10 text-center">
                <CheckCircle className="h-10 w-10 mx-auto text-muted-foreground/30 mb-3" aria-hidden="true" />
                <p className="text-muted-foreground text-sm font-medium">No active tickets</p>
                <p className="text-xs text-muted-foreground mt-1">Great work! Create a new ticket to get started.</p>
              </CardContent>
            </Card>
          )}

          {!loading && tickets.length > 0 && (
            <>
              <div className="space-y-2">
                {visibleTickets.map((ticket) => (
              <button
                key={ticket.ticket_id}
                onClick={() => navigate(`/field/ticket/${ticket.ticket_id}`)}
                className={cn(
                  'w-full text-left rounded-lg border bg-card p-4 transition-all cursor-pointer',
                  'hover:shadow-md hover:-translate-y-0.5',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1',
                  ticket.priority === 'high'
                    ? 'border-l-[3px] border-l-destructive hover:border-destructive/40'
                    : ticket.priority === 'medium'
                    ? 'border-l-[3px] border-l-amber-400 hover:border-amber-300/40'
                    : 'border-l-[3px] border-l-emerald-400 hover:border-emerald-300/40'
                )}
                aria-label={`View ticket ${ticket.ticket_id}: ${ticket.issue_text.slice(0, 60)}`}
              >
                <div className="flex items-start justify-between gap-2 mb-2">
                  <span className="text-[10px] font-mono text-muted-foreground">{ticket.ticket_id}</span>
                  <StatusBadge status={ticket.status} />
                </div>
                <p className="text-sm font-medium line-clamp-2 mb-3">{ticket.issue_text}</p>
                <div className="flex items-center justify-between">
                  <span className="text-xs text-muted-foreground flex items-center gap-1">
                    <Clock className="h-3 w-3" aria-hidden="true" />
                    {new Date(ticket.created_at).toLocaleDateString()}
                  </span>
                  <Badge
                    variant="outline"
                    className={cn(
                      'text-[10px] font-semibold uppercase',
                      ticket.priority === 'high'
                        ? 'border-destructive/40 bg-destructive/10 text-destructive'
                        : ticket.priority === 'medium'
                        ? 'border-amber-300 bg-amber-50 text-amber-700 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-300'
                        : 'border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                    )}
                  >
                    {ticket.priority}
                  </Badge>
                </div>
                {ticket.offline_created && (
                  <p className="mt-1.5 text-[11px] text-amber-600 dark:text-amber-400 flex items-center gap-1">
                    <WifiOff className="h-3 w-3" aria-hidden="true" />
                    Created offline
                  </p>
                )}
              </button>
                ))}
              </div>
              {hasMoreTickets && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setTicketsListExpanded(prev => !prev)}
                  className="w-full mt-2 gap-1.5 text-muted-foreground cursor-pointer"
                  aria-expanded={ticketsListExpanded}
                >
                  {ticketsListExpanded ? (
                    <>
                      <ChevronUp className="h-4 w-4" aria-hidden="true" />
                      Show less
                    </>
                  ) : (
                    <>
                      <ChevronDown className="h-4 w-4" aria-hidden="true" />
                      Show {hiddenTicketsCount} more ticket{hiddenTicketsCount !== 1 ? 's' : ''}
                    </>
                  )}
                </Button>
              )}
            </>
          )}
        </section>

        {/* Intelligence Panel */}
        <Card className="bg-slate-950 text-white border-0 shadow-xl overflow-hidden relative">
          <div className="absolute inset-0 bg-gradient-to-br from-sky-500/5 via-transparent to-violet-500/5" />
          <CardHeader className="pb-3 relative z-10">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[11px] uppercase tracking-wider text-slate-400">Operations Pulse</p>
                <CardTitle className="text-lg text-white">Live Service Performance</CardTitle>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4 relative z-10">
            <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
              {[
                { label: 'Active Tickets', value: activeTickets.length, colorClass: 'text-sky-300' },
                { label: 'In Progress', value: inProgress.length, colorClass: 'text-emerald-300' },
                { label: 'High Priority', value: highPriority, colorClass: 'text-rose-300' },
                { label: 'Evidence Quality', value: `${evidencePct}%`, colorClass: 'text-amber-300' },
                { label: 'Offline Created', value: tickets.filter(t => t.offline_created).length, colorClass: 'text-violet-300' },
              ].map(({ label, value, colorClass }) => (
                <div key={label} className="rounded-lg border border-white/10 bg-white/5 p-3">
                  <p className="text-[11px] text-slate-400 uppercase tracking-wide">{label}</p>
                  <p className={cn('text-2xl font-bold tabular-nums mt-1', colorClass)}>{value}</p>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
              <div className="rounded-lg border border-white/10 bg-white/5 p-3">
                <div className="flex items-center justify-between mb-2">
                  <p className="text-xs text-slate-300 font-medium flex items-center gap-1">
                    <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" /> Created (7d)
                  </p>
                  <span className="text-[11px] text-slate-500">{createdToday} today</span>
                </div>
                <Sparkline values={createdTrend} colorClass="text-sky-300" />
                <div className="mt-1 flex justify-between text-[10px] text-slate-600">
                  {trendLabels.map(l => <span key={l}>{l}</span>)}
                </div>
              </div>
              <div className="rounded-lg border border-white/10 bg-white/5 p-3">
                <div className="flex items-center justify-between mb-2">
                  <p className="text-xs text-slate-300 font-medium flex items-center gap-1">
                    <CheckCircle className="h-3.5 w-3.5" aria-hidden="true" /> Resolved (7d)
                  </p>
                  <span className="text-[11px] text-slate-500">{resolvedToday} today</span>
                </div>
                <Sparkline values={resolvedTrend} colorClass="text-emerald-300" />
                <div className="mt-1 flex justify-between text-[10px] text-slate-600">
                  {trendLabels.map(l => <span key={l}>{l}</span>)}
                </div>
              </div>
              <div className="rounded-lg border border-white/10 bg-white/5 p-3 space-y-2">
                <p className="text-xs text-slate-300 font-medium flex items-center gap-1">
                  <Gauge className="h-3.5 w-3.5" aria-hidden="true" /> Operational Tempo
                </p>
                <div className="flex items-end justify-between">
                  <div>
                    <p className="text-[11px] text-slate-500">Avg ticket age</p>
                    <p className="text-xl font-bold text-violet-300 tabular-nums">{avgAgeHours}h</p>
                  </div>
                  <div className="text-right">
                    <p className="text-[11px] text-slate-500">Pending approvals</p>
                    <p className="text-xl font-bold text-amber-300 tabular-nums">{pending.length}</p>
                  </div>
                </div>
                <Progress value={evidencePct} className="h-1.5 bg-white/10 [&>div]:bg-gradient-to-r [&>div]:from-sky-400 [&>div]:to-violet-400" />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* AI System Overview */}
        {sysStats && (
          <Card className="border-primary/20 bg-gradient-to-br from-primary/5 to-background">
            <CardHeader className="pb-2">
              <div className="flex items-center gap-2">
                <Brain className="h-4 w-4 text-primary" aria-hidden="true" />
                <CardTitle className="text-sm font-semibold">Open-Source AI Agent System</CardTitle>
                <Badge variant="outline" className="ml-auto text-[10px] font-mono border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                  Local · Ollama
                </Badge>
              </div>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-3 gap-3 mb-3">
                {[
                  { icon: Database, label: 'Fault Codes', value: sysStats.fault_code_count, color: 'text-sky-600 dark:text-sky-400' },
                  { icon: Cpu, label: 'Training Tickets', value: sysStats.synthetic_ticket_count, color: 'text-violet-600 dark:text-violet-400' },
                  { icon: BookOpen, label: 'Knowledge Docs', value: sysStats.knowledge_docs, color: 'text-amber-600 dark:text-amber-400' },
                ].map(({ icon: Icon, label, value, color }) => (
                  <div key={label} className="rounded-md bg-background/80 border border-border p-2.5 text-center">
                    <Icon className={`h-4 w-4 mx-auto mb-1 ${color}`} aria-hidden="true" />
                    <p className={`text-lg font-bold tabular-nums ${color}`}>{value}</p>
                    <p className="text-[10px] text-muted-foreground">{label}</p>
                  </div>
                ))}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(sysStats.agents ?? []).map(agent => (
                  <Badge key={agent} variant="secondary" className="text-[10px] font-mono">
                    {agent}
                  </Badge>
                ))}
              </div>
              <p className="text-[11px] text-muted-foreground mt-2">
                Powered by Ollama (llama3 / mistral) with ChromaDB vector RAG, confidence calibration, and Platt scaling.
                All agents run locally — no data leaves your machine.
              </p>
            </CardContent>
          </Card>
        )}

        {/* Workflow Distribution */}
        <Card className="max-w-md">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-semibold uppercase tracking-wide flex items-center gap-2">
                <BarChart3 className="h-4 w-4" aria-hidden="true" />
                Workflow Distribution
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {statusCounts.map(({ status, count }) => {
                const pct = tickets.length > 0 ? Math.round((count / tickets.length) * 100) : 0
                return (
                  <div key={status}>
                    <div className="flex items-center justify-between text-xs text-muted-foreground mb-1">
                      <span>{STATUS_LABEL[status]}</span>
                      <span className="tabular-nums font-medium">{count} ({pct}%)</span>
                    </div>
                    <Progress value={pct} className="h-1.5" />
                  </div>
                )
              })}
              <Separator />
              <div className="space-y-1 text-xs">
                <p className="font-semibold text-muted-foreground uppercase tracking-wide text-[10px]">Priority Load</p>
                {[
                  { label: 'High', count: tickets.filter(t => t.priority === 'high').length, cls: 'text-destructive' },
                  { label: 'Medium', count: tickets.filter(t => t.priority === 'medium').length, cls: 'text-amber-600' },
                  { label: 'Low', count: tickets.filter(t => t.priority === 'low').length, cls: 'text-emerald-600' },
                ].map(({ label, count, cls }) => (
                  <p key={label} className="flex justify-between">
                    <span className={cls}>{label}</span>
                    <span className="font-medium tabular-nums">{count}</span>
                  </p>
                ))}
              </div>
            </CardContent>
          </Card>

        {/* Stats footer */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            { label: 'Tickets Opened Today', value: createdToday, colorClass: 'text-primary' },
            { label: 'Resolved Today', value: resolvedToday, colorClass: 'text-emerald-600' },
            { label: 'Escalation Rate', value: `${tickets.length ? Math.round((pending.length / tickets.length) * 100) : 0}%`, colorClass: 'text-amber-600' },
            { label: 'Readiness Index', value: `${Math.max(0, 100 - pending.length * 8)}%`, colorClass: 'text-violet-600' },
          ].map(({ label, value, colorClass }) => (
            <Card key={label}>
              <CardContent className="p-3">
                <p className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</p>
                <p className={cn('text-xl font-bold tabular-nums mt-0.5', colorClass)}>{value}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </PageContainer>
    </AppShell>
  )
}
