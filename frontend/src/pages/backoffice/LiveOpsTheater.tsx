import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
  ChevronLeft,
  Radio,
  Clock3,
  ShieldAlert,
  FileText,
  Wifi,
  WifiOff,
  Activity,
} from 'lucide-react'

import { useWebSocket } from '../../hooks/useWebSocket'
import { fetchTickets, fetchWorkflowEvents, fetchWorkflowStatus } from '../../services/api'
import type {
  ServiceTicket,
  TicketStatus,
  WorkflowEventView,
  WorkflowStatusResponse,
  WsMessage,
  WsWorkflowEventMsg,
} from '../../types'
import { StatusBadge } from '../../components/StatusBadge'
import { RiskBadge } from '../../components/RiskBadge'
import { SupervisorTabBar } from '../../components/SupervisorTabBar'

const TICKET_STATUS_SET = new Set<string>([
  'DRAFT',
  'COLLECTING_EVIDENCE',
  'TRIAGING',
  'PENDING_APPROVAL',
  'APPROVED',
  'IN_PROGRESS',
  'RESOLVED',
])

const EVENT_LABELS: Record<string, string> = {
  WORKFLOW_STARTED: 'Workflow started',
  FALLBACK_ENGAGED: 'Fallback engaged',
  AGENT_STARTED: 'Agent started',
  AGENT_COMPLETED: 'Agent completed',
  AGENT_FAILED: 'Agent failed',
  ESCALATION_RAISED: 'Escalation raised',
  WORKFLOW_COMPLETED: 'Workflow completed',
}

const EVENT_ACCENT: Record<string, string> = {
  WORKFLOW_STARTED: 'border-sky-200 bg-sky-50',
  FALLBACK_ENGAGED: 'border-slate-300 bg-slate-100',
  AGENT_STARTED: 'border-indigo-200 bg-indigo-50',
  AGENT_COMPLETED: 'border-emerald-200 bg-emerald-50',
  AGENT_FAILED: 'border-rose-200 bg-rose-50',
  ESCALATION_RAISED: 'border-amber-200 bg-amber-50',
  WORKFLOW_COMPLETED: 'border-cyan-200 bg-cyan-50',
}

function pickLiveTicket(tickets: ServiceTicket[]): ServiceTicket | null {
  const statusScore: Record<string, number> = {
    PENDING_APPROVAL: 6,
    TRIAGING: 5,
    IN_PROGRESS: 4,
    APPROVED: 3,
    COLLECTING_EVIDENCE: 2,
    DRAFT: 1,
    RESOLVED: 0,
  }
  const priorityScore: Record<string, number> = { high: 3, medium: 2, low: 1 }
  const active = tickets.filter((t) => t.status !== 'RESOLVED')
  if (!active.length) return tickets[0] ?? null
  return active.sort((a, b) => {
    const scoreA = (statusScore[a.status] ?? 0) * 10 + (priorityScore[a.priority] ?? 0)
    const scoreB = (statusScore[b.status] ?? 0) * 10 + (priorityScore[b.priority] ?? 0)
    if (scoreA !== scoreB) return scoreB - scoreA
    return new Date(b.updated_at ?? b.created_at).getTime() - new Date(a.updated_at ?? a.created_at).getTime()
  })[0]
}

function mergeEvents(prev: WorkflowEventView[], incoming: WorkflowEventView[]): WorkflowEventView[] {
  const byId = new Map<number, WorkflowEventView>()
  for (const event of prev) byId.set(event.event_id, event)
  for (const event of incoming) byId.set(event.event_id, event)
  return Array.from(byId.values()).sort((a, b) => a.event_id - b.event_id)
}

function coerceTicketStatus(raw: unknown): TicketStatus | null {
  if (typeof raw !== 'string') return null
  if (!TICKET_STATUS_SET.has(raw)) return null
  return raw as TicketStatus
}

function formatDuration(durationMs?: number | null): string {
  if (!durationMs || durationMs <= 0) return '—'
  const sec = Math.round(durationMs / 1000)
  if (sec < 60) return `${sec}s`
  const min = Math.floor(sec / 60)
  const rem = sec % 60
  return `${min}m ${rem}s`
}

export default function LiveOpsTheater() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const [tickets, setTickets] = useState<ServiceTicket[]>([])
  const [selectedTicketId, setSelectedTicketId] = useState<string>(searchParams.get('ticketId') ?? '')
  const [selectedWorkflowId, setSelectedWorkflowId] = useState<string>(searchParams.get('workflowId') ?? '')
  const [events, setEvents] = useState<WorkflowEventView[]>([])
  const [status, setStatus] = useState<WorkflowStatusResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [lastTickAt, setLastTickAt] = useState(Date.now())

  const lastEventIdRef = useRef<number>(0)
  const prevConnectedRef = useRef<boolean>(false)

  const onWsMessage = useCallback((msg: WsMessage) => {
    if (msg.type !== 'WORKFLOW_EVENT') return
    const wfMsg = msg as WsWorkflowEventMsg
    if (!selectedWorkflowId || wfMsg.event.workflow_id !== selectedWorkflowId) return
    setEvents((prev) => mergeEvents(prev, [wfMsg.event]))
    setStatus((prev) =>
      prev
        ? {
            ...prev,
            current_stage: wfMsg.event.stage,
            last_event_type: wfMsg.event.event_type,
            state: wfMsg.workflow_state,
            updated_at: wfMsg.event.ended_at ?? wfMsg.event.timestamp,
          }
        : prev,
    )
  }, [selectedWorkflowId])

  const wsConnected = useWebSocket('supervisor', onWsMessage)

  useEffect(() => {
    const timer = setInterval(() => setLastTickAt(Date.now()), 30_000)
    return () => clearInterval(timer)
  }, [])

  const loadTickets = useCallback(async () => {
    const all = await fetchTickets({ limit: 200 })
    setTickets(all)

    const currentFromQuery = searchParams.get('ticketId')
    const found = currentFromQuery ? all.find((t) => t.ticket_id === currentFromQuery) : null
    const picked = found ?? pickLiveTicket(all)
    if (!picked) return

    setSelectedTicketId(picked.ticket_id)
    setSelectedWorkflowId(picked.workflow_id)
    setSearchParams({ ticketId: picked.ticket_id, workflowId: picked.workflow_id }, { replace: true })
  }, [searchParams, setSearchParams])

  const loadWorkflow = useCallback(async (incremental: boolean) => {
    if (!selectedWorkflowId) return
    const params = incremental && lastEventIdRef.current > 0
      ? { after_event_id: lastEventIdRef.current, limit: 500 }
      : { limit: 500 }

    const [eventsResult, statusResult] = await Promise.allSettled([
      fetchWorkflowEvents(selectedWorkflowId, params),
      fetchWorkflowStatus(selectedWorkflowId),
    ])

    if (eventsResult.status === 'fulfilled') {
      setEvents((prev) => mergeEvents(incremental ? prev : [], eventsResult.value))
    }
    if (statusResult.status === 'fulfilled') {
      setStatus(statusResult.value)
    }

    if (eventsResult.status === 'rejected' && !incremental) {
      setError('Could not load workflow timeline for this ticket yet.')
      setEvents([])
      setStatus(null)
    } else {
      setError(null)
    }
  }, [selectedWorkflowId])

  useEffect(() => {
    let mounted = true
    ;(async () => {
      setLoading(true)
      try {
        await loadTickets()
      } catch {
        if (mounted) setError('Could not load tickets for Live Ops.')
      } finally {
        if (mounted) setLoading(false)
      }
    })()
    return () => {
      mounted = false
    }
  }, [loadTickets])

  useEffect(() => {
    if (!selectedWorkflowId) return
    setEvents([])
    setStatus(null)
    lastEventIdRef.current = 0
    void loadWorkflow(false)
  }, [selectedWorkflowId, loadWorkflow])

  useEffect(() => {
    if (!wsConnected || !selectedWorkflowId) {
      prevConnectedRef.current = wsConnected
      return
    }
    if (!prevConnectedRef.current) {
      void loadWorkflow(true)
    }
    prevConnectedRef.current = wsConnected
  }, [wsConnected, selectedWorkflowId, loadWorkflow])

  useEffect(() => {
    if (!events.length) return
    lastEventIdRef.current = events[events.length - 1].event_id
  }, [events])

  const selectedTicket = useMemo(
    () => tickets.find((t) => t.ticket_id === selectedTicketId) ?? null,
    [tickets, selectedTicketId],
  )

  const lastEvent = events.length ? events[events.length - 1] : null
  const fallbackSeen = events.some((e) => e.event_type === 'FALLBACK_ENGAGED')
  const sourceMode = fallbackSeen || lastEvent?.payload?.source_mode === 'fallback' ? 'fallback' : 'llm'

  const effectiveStatus = useMemo<TicketStatus | null>(() => {
    const fromPayload = coerceTicketStatus(lastEvent?.payload?.status)
    return selectedTicket?.status ?? fromPayload
  }, [lastEvent, selectedTicket])

  const escalationEvent = [...events].reverse().find((e) => e.event_type === 'ESCALATION_RAISED') ?? null
  const slaMinutesRemaining = useMemo(() => {
    if (!escalationEvent) return null
    const raisedAt = new Date(escalationEvent.timestamp).getTime()
    const dueAt = raisedAt + 30 * 60 * 1000
    const diffMs = dueAt - lastTickAt
    return Math.max(0, Math.ceil(diffMs / 60_000))
  }, [escalationEvent, lastTickAt])

  const topReasonCodes = useMemo(() => {
    const all = events.flatMap((e) => e.reason_codes ?? [])
    return Array.from(new Set(all)).slice(0, 6)
  }, [events])

  const latestRisk = useMemo(() => {
    for (let idx = events.length - 1; idx >= 0; idx -= 1) {
      const risk = events[idx].risk_level
      if (risk) return risk
    }
    return 'unknown'
  }, [events])

  const handleTicketChange = (ticketId: string) => {
    const next = tickets.find((t) => t.ticket_id === ticketId)
    if (!next) return
    setSelectedTicketId(next.ticket_id)
    setSelectedWorkflowId(next.workflow_id)
    setSearchParams({ ticketId: next.ticket_id, workflowId: next.workflow_id }, { replace: true })
  }

  return (
    <div className="app-shell">
      <header className="page-header px-4">
        <button onClick={() => navigate('/supervisor')} className="text-slate-200 hover:text-white" aria-label="Back to dashboard">
          <ChevronLeft size={22} />
        </button>
        <div className="text-center">
          <p className="text-xs text-slate-200">Supervisor Live Ops</p>
          <h1 className="text-sm font-bold">War Room</h1>
        </div>
        <span
          className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-[11px] ${
            wsConnected ? 'bg-emerald-500/20 text-emerald-100' : 'bg-rose-500/20 text-rose-100'
          }`}
        >
          {wsConnected ? <Wifi size={12} /> : <WifiOff size={12} />}
          {wsConnected ? 'Live' : 'Reconnecting'}
        </span>
      </header>

      <main className="content-reveal mx-auto w-full max-w-xl space-y-4 px-4 py-4 pb-24">
        {loading && <p className="text-center text-sm text-slate-500 py-8">Loading live theater…</p>}

        {!loading && (
          <>
            <div className="card space-y-3">
              <p className="label mb-0">Now Tracking</p>
              <label className="text-xs text-slate-500">Ticket</label>
              <select
                className="input-field"
                value={selectedTicketId}
                onChange={(e) => handleTicketChange(e.target.value)}
              >
                {tickets.map((ticket) => (
                  <option key={ticket.ticket_id} value={ticket.ticket_id}>
                    {ticket.ticket_id} • {ticket.status} • {ticket.priority.toUpperCase()}
                  </option>
                ))}
              </select>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <p className="text-[11px] uppercase tracking-[0.08em] text-slate-500">Status</p>
                  {effectiveStatus ? <StatusBadge status={effectiveStatus} /> : <p className="text-sm text-slate-500">—</p>}
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <p className="text-[11px] uppercase tracking-[0.08em] text-slate-500">Source</p>
                  <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-semibold ${
                    sourceMode === 'fallback' ? 'bg-slate-200 text-slate-700' : 'bg-emerald-100 text-emerald-700'
                  }`}>
                    {sourceMode === 'fallback' ? 'Fallback' : 'LLM'}
                  </span>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <p className="text-[11px] uppercase tracking-[0.08em] text-slate-500">Approval SLA</p>
                  <p className="text-sm font-semibold text-slate-700">
                    {slaMinutesRemaining == null ? 'No escalation' : `${slaMinutesRemaining}m left`}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600">
                <span className="flex items-center gap-1">
                  <Activity size={14} />
                  {status ? `${status.state} • ${status.current_stage}` : 'Waiting for workflow events'}
                </span>
                <span>{status?.eta_seconds != null ? `ETA ~${Math.max(0, status.eta_seconds)}s` : 'ETA unavailable'}</span>
              </div>
            </div>

            <div className="card space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-slate-800">Stage Rail</h2>
                {lastEvent && (
                  <span className="text-xs text-slate-500">
                    Last update {new Date(lastEvent.timestamp).toLocaleTimeString()}
                  </span>
                )}
              </div>
              {error && (
                <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">{error}</p>
              )}
              {events.length === 0 && !error && (
                <p className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-5 text-center text-xs text-slate-500">
                  No events yet. Start a workflow or pick a different ticket.
                </p>
              )}
              <div className="space-y-2">
                {events.map((event) => (
                  <div
                    key={event.event_id}
                    className={`rounded-xl border p-3 ${EVENT_ACCENT[event.event_type] ?? 'border-slate-200 bg-slate-50'}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-slate-800">
                        {EVENT_LABELS[event.event_type] ?? event.event_type}
                      </p>
                      <span className="text-xs text-slate-500">
                        {new Date(event.timestamp).toLocaleTimeString()}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 mt-1">
                      Stage: {event.stage}
                      {event.agent_name ? ` • ${event.agent_name}` : ''}
                      {event.duration_ms ? ` • ${formatDuration(event.duration_ms)}` : ''}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      {event.risk_level && <RiskBadge level={event.risk_level} size="sm" />}
                      {event.confidence != null && (
                        <span className="rounded-full bg-white/70 px-2 py-0.5 text-xs font-semibold text-slate-700">
                          {Math.round(event.confidence * 100)}% confidence
                        </span>
                      )}
                      {event.reason_codes?.slice(0, 3).map((reason) => (
                        <span key={reason} className="rounded-full bg-white/70 px-2 py-0.5 text-[11px] font-mono text-slate-700">
                          {reason}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="card space-y-3">
              <h2 className="text-sm font-semibold text-slate-800">Intervention Panel</h2>
              <div className="flex flex-wrap items-center gap-2">
                <RiskBadge level={latestRisk} size="sm" />
                {topReasonCodes.map((reason) => (
                  <span key={reason} className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-mono text-amber-800">
                    {reason}
                  </span>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => navigate('/supervisor/escalations')}
                  className="btn-secondary w-full justify-center"
                >
                  <ShieldAlert size={14} />
                  Escalations
                </button>
                <button
                  onClick={() => navigate('/supervisor/audit')}
                  className="btn-secondary w-full justify-center"
                >
                  <FileText size={14} />
                  Audit Trail
                </button>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600">
                <p className="flex items-center gap-1 font-semibold text-slate-700">
                  <Radio size={12} />
                  Live replay is active
                </p>
                <p className="mt-1">
                  On reconnect, the theater backfills events using <code>after_event_id</code> so no stage updates are lost.
                </p>
              </div>
            </div>
          </>
        )}
      </main>

      <SupervisorTabBar />
    </div>
  )
}
