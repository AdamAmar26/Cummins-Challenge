import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Radio, Clock3, ShieldAlert, FileText, WifiOff, Activity, RefreshCw, User } from 'lucide-react'
import { useWebSocket } from '../../hooks/useWebSocket'
import { fetchTickets, fetchTicketWorkflowTimeline, fetchWorkflowStatus } from '../../services/dataService'
import type { ServiceTicket, TicketStatus, WorkflowEventView, WorkflowStatusResponse, WsMessage, WsWorkflowEventMsg } from '../../types'
import { StatusBadge } from '../../components/StatusBadge'
import { RiskBadge } from '../../components/RiskBadge'
import { AppShell } from '@/components/layout/AppShell'
import { TopBar } from '@/components/layout/TopBar'
import { BottomNav } from '@/components/layout/BottomNav'
import { PageContainer } from '@/components/layout/PageContainer'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import { ScrollArea } from '@/components/ui/scroll-area'
import { useAuth } from '../../context/AuthContext'
import { useTheme } from '../../hooks/useTheme'
import { useOnlineStatus } from '../../hooks/useOnlineStatus'
import { cn } from '@/lib/utils'
import { LayoutDashboard, ListChecks, BarChart3 } from 'lucide-react'

const SUPERVISOR_NAV = [
  { to: '/supervisor', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/supervisor/escalations', label: 'Approvals', icon: ListChecks },
  { to: '/supervisor/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/supervisor/audit', label: 'Audit Log', icon: FileText },
  { to: '/supervisor/live', label: 'Live Ops', icon: Activity },
]

const TICKET_STATUS_SET = new Set(['DRAFT', 'COLLECTING_EVIDENCE', 'TRIAGING', 'PENDING_APPROVAL', 'APPROVED', 'IN_PROGRESS', 'RESOLVED'])

const EVENT_LABELS: Record<string, string> = {
  WORKFLOW_STARTED: 'Workflow started',
  FALLBACK_ENGAGED: 'Fallback engaged',
  AGENT_STARTED: 'Agent started',
  AGENT_COMPLETED: 'Agent completed',
  AGENT_FAILED: 'Agent failed',
  ESCALATION_RAISED: 'Escalation raised',
  WORKFLOW_COMPLETED: 'Workflow completed',
}

const EVENT_DOT_CLASS: Record<string, string> = {
  WORKFLOW_STARTED: 'bg-sky-500',
  FALLBACK_ENGAGED: 'bg-muted-foreground',
  AGENT_STARTED: 'bg-violet-500',
  AGENT_COMPLETED: 'bg-emerald-500',
  AGENT_FAILED: 'bg-destructive',
  ESCALATION_RAISED: 'bg-amber-500',
  WORKFLOW_COMPLETED: 'bg-cyan-500',
}

function pickLiveTicket(tickets: ServiceTicket[]): ServiceTicket | null {
  const statusScore: Record<string, number> = { PENDING_APPROVAL: 6, TRIAGING: 5, IN_PROGRESS: 4, APPROVED: 3, COLLECTING_EVIDENCE: 2, DRAFT: 1, RESOLVED: 0 }
  const priorityScore: Record<string, number> = { high: 3, medium: 2, low: 1 }
  const active = tickets.filter(t => t.status !== 'RESOLVED')
  if (!active.length) return tickets[0] ?? null
  return active.sort((a, b) => {
    const sA = (statusScore[a.status] ?? 0) * 10 + (priorityScore[a.priority] ?? 0)
    const sB = (statusScore[b.status] ?? 0) * 10 + (priorityScore[b.priority] ?? 0)
    return sA !== sB ? sB - sA : new Date(b.updated_at ?? b.created_at).getTime() - new Date(a.updated_at ?? a.created_at).getTime()
  })[0]
}

function mergeEvents(prev: WorkflowEventView[], incoming: WorkflowEventView[]): WorkflowEventView[] {
  const byId = new Map<number, WorkflowEventView>()
  for (const e of prev) byId.set(e.event_id, e)
  for (const e of incoming) byId.set(e.event_id, e)
  return Array.from(byId.values()).sort((a, b) => a.event_id - b.event_id)
}

function formatDuration(ms?: number | null): string {
  if (!ms || ms <= 0) return '—'
  const sec = Math.round(ms / 1000)
  if (sec < 60) return `${sec}s`
  return `${Math.floor(sec / 60)}m ${sec % 60}s`
}

export default function LiveOpsTheater() {
  const navigate = useNavigate()
  const { user, logout } = useAuth()
  const { isDark, toggle: toggleTheme } = useTheme()
  const isOnlineStatus = useOnlineStatus()
  const [searchParams, setSearchParams] = useSearchParams()
  const [tickets, setTickets] = useState<ServiceTicket[]>([])
  const [selectedTicketId, setSelectedTicketId] = useState<string>(searchParams.get('ticketId') ?? '')
  const [selectedWorkflowId, setSelectedWorkflowId] = useState<string>(searchParams.get('workflowId') ?? '')
  const [events, setEvents] = useState<WorkflowEventView[]>([])
  const [status, setStatus] = useState<WorkflowStatusResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const lastEventIdRef = useRef<number>(0)

  const onWsMessage = useCallback((msg: WsMessage) => {
    if (msg.type !== 'WORKFLOW_EVENT') return
    const wfMsg = msg as WsWorkflowEventMsg
    if (!selectedWorkflowId || wfMsg.event.workflow_id !== selectedWorkflowId) return
    setEvents(prev => mergeEvents(prev, [wfMsg.event]))
    setStatus(prev => prev ? { ...prev, current_stage: wfMsg.event.stage, last_event_type: wfMsg.event.event_type, state: wfMsg.workflow_state, updated_at: wfMsg.event.ended_at ?? wfMsg.event.timestamp } : prev)
  }, [selectedWorkflowId])

  const wsConnected = useWebSocket('supervisor', onWsMessage)

  const loadTickets = useCallback(async () => {
    const all = await fetchTickets({ limit: 200 })
    setTickets(all)
    const currentFromQuery = searchParams.get('ticketId')
    const found = currentFromQuery ? all.find(t => t.ticket_id === currentFromQuery) : null
    const picked = found ?? pickLiveTicket(all)
    if (!picked) return
    if (!selectedTicketId) setSelectedTicketId(picked.ticket_id)
  }, [searchParams, selectedTicketId])

  const loadWorkflowForTicket = useCallback(async (ticketId: string, workflowIdHint?: string) => {
    if (!ticketId) return
    setError(null)
    setLoading(true)
    try {
      const eventsData = await fetchTicketWorkflowTimeline(ticketId)
      setEvents(eventsData.events)
      if (eventsData.events.length) lastEventIdRef.current = eventsData.events[eventsData.events.length - 1].event_id

      const wfId = workflowIdHint ?? eventsData.workflow_id ?? eventsData.events[0]?.workflow_id
      if (wfId) {
        setSelectedWorkflowId(wfId)
        try {
          const statusData = await fetchWorkflowStatus(wfId)
          setStatus(statusData)
        } catch {}
      }
    } catch {
      setError('Could not load workflow events')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { loadTickets().catch(console.error) }, [loadTickets])

  useEffect(() => {
    if (selectedTicketId) {
      setSearchParams(p => { const n = new URLSearchParams(p); n.set('ticketId', selectedTicketId); return n }, { replace: true })
      loadWorkflowForTicket(selectedTicketId).catch(console.error)
    }
  }, [selectedTicketId, loadWorkflowForTicket, setSearchParams])

  const selectedTicket = useMemo(() => tickets.find(t => t.ticket_id === selectedTicketId) ?? null, [tickets, selectedTicketId])
  const isActive = !!selectedTicket && selectedTicket.status !== 'RESOLVED'
  const sourceMode = events.some(e => e.event_type === 'FALLBACK_ENGAGED') ? 'fallback' : 'llm'

  return (
    <AppShell>
      <TopBar
        variant="supervisor"
        userName={user?.name ?? 'Supervisor'}
        onLogout={() => { logout(); navigate('/login') }}
        onThemeToggle={toggleTheme}
        isDarkMode={isDark}
        isOnline={isOnlineStatus}
      />

      <PageContainer hasBottomNav className="space-y-4 animate-content-reveal">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h1 className="text-xl font-bold tracking-tight">Live Ops Theater</h1>
            <p className="text-sm text-muted-foreground">Real-time workflow event monitor &middot; AI agent pipeline visibility</p>
          </div>
          <div className="flex items-center gap-2">
            <Badge
              variant="outline"
              className={cn('gap-1.5', wsConnected
                ? 'border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                : 'border-destructive/40 bg-destructive/10 text-destructive'
              )}
              aria-live="polite"
            >
              {wsConnected ? (
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
                </span>
              ) : (
                <WifiOff className="h-3 w-3" aria-hidden="true" />
              )}
              {wsConnected ? 'Live' : 'Disconnected'}
            </Badge>
            <Button variant="outline" size="sm" onClick={() => loadWorkflowForTicket(selectedTicketId)} aria-label="Refresh events" className="gap-1.5 cursor-pointer">
              <RefreshCw className={cn('h-3.5 w-3.5', loading && 'animate-spin')} aria-hidden="true" />
            </Button>
          </div>
        </div>

        {/* Ticket selector */}
        <div className="flex gap-3 flex-wrap">
          <Select value={selectedTicketId} onValueChange={setSelectedTicketId}>
            <SelectTrigger className="w-full sm:w-80" aria-label="Select ticket">
              <SelectValue placeholder="Select ticket…" />
            </SelectTrigger>
            <SelectContent>
              {tickets.map(t => (
                <SelectItem key={t.ticket_id} value={t.ticket_id}>
                  <span className="font-mono text-xs">{t.ticket_id.slice(0, 12)}…</span>
                  <span className="ml-2 text-muted-foreground">{t.status}</span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Status card */}
        {selectedTicket && (
          <Card>
            <CardContent className="pt-4 pb-4">
              <div className="flex items-start justify-between gap-3 flex-wrap">
                <div>
                  <p className="text-[11px] font-mono text-muted-foreground">{selectedTicket.ticket_id}</p>
                  <p className="text-sm font-semibold mt-0.5 line-clamp-2">{selectedTicket.issue_text}</p>
                  {selectedTicket.assigned_tech && (
                    <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
                      <User className="h-3 w-3" aria-hidden="true" />
                      Submitted by <span className="font-medium text-foreground">{selectedTicket.assigned_tech}</span>
                    </p>
                  )}
                  <div className="flex items-center gap-2 mt-2">
                    <StatusBadge status={selectedTicket.status} />
                    <span className="text-xs text-muted-foreground capitalize">{selectedTicket.priority} priority</span>
                    <Badge variant="outline" className={cn('text-[10px]', sourceMode === 'llm' ? 'border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-700 dark:bg-emerald-950 dark:text-emerald-300' : 'border-border')}>
                      {sourceMode === 'llm' ? 'LLM' : 'Fallback'}
                    </Badge>
                  </div>
                </div>
                {status && (
                  <div className="text-right text-xs text-muted-foreground space-y-0.5">
                    <p className="font-medium">{status.current_stage}</p>
                    <p>{status.last_event_type?.replace(/_/g, ' ')}</p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Timeline */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-semibold uppercase tracking-wide flex items-center gap-2">
              <Activity className="h-4 w-4" aria-hidden="true" />
              Workflow Timeline
              {events.length > 0 && <Badge variant="secondary" className="ml-auto">{events.length} events</Badge>}
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            {loading && (
              <div className="flex items-center justify-center py-8 text-muted-foreground gap-2">
                <RefreshCw className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span className="text-sm">Loading events…</span>
              </div>
            )}

            {!loading && events.length === 0 && (
              <div className="text-center py-8 space-y-2">
                <Radio className="h-8 w-8 mx-auto text-muted-foreground/40" aria-hidden="true" />
                <p className="text-sm text-muted-foreground">No events yet for this ticket.</p>
                {isActive && <p className="text-xs text-muted-foreground">Events will appear in real-time as the workflow progresses.</p>}
              </div>
            )}

            {!loading && events.length > 0 && (
              <ScrollArea className="max-h-96">
                <ol className="relative space-y-0 pl-5" aria-label="Workflow timeline">
                  {events.map((event, i) => {
                    const isLast = i === events.length - 1
                    const dotClass = EVENT_DOT_CLASS[event.event_type] ?? 'bg-muted-foreground'
                    return (
                      <li key={event.event_id} className="relative pb-4">
                        {!isLast && <div className="absolute left-[-17px] top-3 h-full w-px bg-border" aria-hidden="true" />}
                        <div className={cn('absolute left-[-20px] top-1.5 h-3 w-3 rounded-full ring-2 ring-background flex-shrink-0', dotClass)} aria-hidden="true" />
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-sm font-semibold">{EVENT_LABELS[event.event_type] ?? event.event_type.replace(/_/g, ' ')}</span>
                            {event.payload?.agent_name != null && (
                              <Badge variant="outline" className="text-[10px]">{String(event.payload.agent_name)}</Badge>
                            )}
                            {event.duration_ms != null && (
                              <span className="text-[10px] text-muted-foreground ml-auto tabular-nums">{formatDuration(event.duration_ms)}</span>
                            )}
                          </div>
                          <p className="text-[11px] text-muted-foreground flex items-center gap-1 mt-0.5">
                            <Clock3 className="h-3 w-3" aria-hidden="true" />
                            {new Date(event.timestamp).toLocaleTimeString()}
                            <span className="mx-1 text-border">·</span>
                            Stage: {event.stage}
                          </p>
                          {event.payload?.error != null && (
                            <p className="text-xs text-destructive mt-0.5">{String(event.payload.error)}</p>
                          )}
                        </div>
                      </li>
                    )
                  })}
                </ol>
              </ScrollArea>
            )}
          </CardContent>
        </Card>
      </PageContainer>

      <BottomNav items={SUPERVISOR_NAV} />
    </AppShell>
  )
}

