import { useEffect, useState, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ListChecks,
  FileText,
  LogOut,
  Bell,
  TrendingUp,
  AlertTriangle,
  CheckCircle,
  Clock3,
  Activity,
  Gauge,
  ShieldAlert,
  Wifi,
  WifiOff,
} from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { useWebSocket } from '../../hooks/useWebSocket'
import { ThemeToggle } from '../../components/ThemeToggle'
import {
  fetchKPIs,
  fetchPendingApprovals,
  fetchTickets,
  fetchAnalyticsOverview,
  fetchEscalationHotspots,
  fetchAgentPerformance,
  fetchApprovalSla,
} from '../../services/api'
import type {
  KPIs,
  PendingApprovalView,
  ServiceTicket,
  TicketStatus,
  WsMessage,
  WsEscalationMsg,
  AnalyticsOverviewResponse,
  EscalationHotspotsResponse,
  AgentPerformanceResponse,
  ApprovalSlaResponse,
  WsWorkflowEventMsg,
} from '../../types'
import { RiskBadge } from '../../components/RiskBadge'
import { StatusBadge } from '../../components/StatusBadge'
import { SupervisorTabBar } from '../../components/SupervisorTabBar'

const LIFECYCLE_STAGES: Array<{ status: TicketStatus; label: string; help: string }> = [
  { status: 'DRAFT', label: 'Filed', help: 'Ticket submitted by field tech' },
  { status: 'COLLECTING_EVIDENCE', label: 'Collecting Evidence', help: 'More diagnostics requested' },
  { status: 'TRIAGING', label: 'AI Triaging', help: 'Agents are analyzing evidence' },
  { status: 'PENDING_APPROVAL', label: 'Pending Approval', help: 'Supervisor decision required' },
  { status: 'APPROVED', label: 'Approved', help: 'Supervisor approved repair plan' },
  { status: 'IN_PROGRESS', label: 'In Progress', help: 'Field team executing repair' },
  { status: 'RESOLVED', label: 'Resolved', help: 'Ticket closed after fix verification' },
]

function ticketFreshness(ticket: ServiceTicket): number {
  return new Date(ticket.updated_at ?? ticket.created_at).getTime()
}

function Sparkline({ values, color }: { values: number[]; color: string }) {
  if (values.length === 0) {
    return <div className="h-10 rounded bg-slate-800/40" />
  }

  const w = 240
  const h = 48
  const min = Math.min(...values)
  const max = Math.max(...values)
  const range = max - min || 1

  const points = values
    .map((v, i) => {
      const x = (i / Math.max(1, values.length - 1)) * w
      const y = h - ((v - min) / range) * h
      return `${x},${y}`
    })
    .join(' ')

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="h-12 w-full" preserveAspectRatio="none">
      <polyline
        fill="none"
        stroke={color}
        strokeWidth="3"
        strokeLinejoin="round"
        strokeLinecap="round"
        points={points}
      />
    </svg>
  )
}

export default function SupervisorDashboard() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [kpis, setKpis] = useState<KPIs | null>(null)
  const [pending, setPending] = useState<PendingApprovalView[]>([])
  const [tickets, setTickets] = useState<ServiceTicket[]>([])
  const [overview, setOverview] = useState<AnalyticsOverviewResponse | null>(null)
  const [hotspots, setHotspots] = useState<EscalationHotspotsResponse | null>(null)
  const [agentPerf, setAgentPerf] = useState<AgentPerformanceResponse | null>(null)
  const [approvalSla, setApprovalSla] = useState<ApprovalSlaResponse | null>(null)
  const [analyticsWindow, setAnalyticsWindow] = useState<'24h' | '7d' | '30d'>('7d')
  const [newAlerts, setNewAlerts] = useState<WsEscalationMsg[]>([])
  const [lastLiveEventAt, setLastLiveEventAt] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    setLoading(true)
    const bucket = analyticsWindow === '24h' ? 'hour' : 'day'

    const [
      kRes,
      pRes,
      tRes,
      overviewRes,
      hotspotsRes,
      agentRes,
      slaRes,
    ] = await Promise.allSettled([
      fetchKPIs(),
      fetchPendingApprovals(),
      fetchTickets({ limit: 200 }),
      fetchAnalyticsOverview({ window: analyticsWindow, bucket }),
      fetchEscalationHotspots({ window: analyticsWindow }),
      fetchAgentPerformance({ window: analyticsWindow }),
      fetchApprovalSla({ window: analyticsWindow, bucket }),
    ])

    if (kRes.status === 'fulfilled') setKpis(kRes.value)
    if (pRes.status === 'fulfilled') setPending(pRes.value)
    if (tRes.status === 'fulfilled') setTickets(tRes.value)
    if (overviewRes.status === 'fulfilled') setOverview(overviewRes.value)
    if (hotspotsRes.status === 'fulfilled') setHotspots(hotspotsRes.value)
    if (agentRes.status === 'fulfilled') setAgentPerf(agentRes.value)
    if (slaRes.status === 'fulfilled') setApprovalSla(slaRes.value)

    setLoading(false)
  }, [analyticsWindow])

  useEffect(() => { void load() }, [load])

  const wsConnected = useWebSocket('supervisor', (msg: WsMessage) => {
    if (msg.type === 'WORKFLOW_EVENT') {
      const liveMsg = msg as WsWorkflowEventMsg
      setLastLiveEventAt(liveMsg.event.timestamp)
      if (liveMsg.event.event_type === 'WORKFLOW_COMPLETED') void load()
      return
    }
    if (msg.type === 'ESCALATION_REQUIRED') {
      const esc = msg as WsEscalationMsg
      setNewAlerts((prev) => [esc, ...prev].slice(0, 10))
      void load()
      return
    }
    if (msg.type === 'APPROVAL_UPDATE') void load()
  })

  const kpiCards = kpis
    ? [
      {
        label: 'Pending Approvals',
        value: kpis.pending_approvals,
        icon: <AlertTriangle size={20} className="text-amber-600" />,
        color: kpis.pending_approvals > 0 ? 'border-amber-300 bg-amber-50' : '',
      },
      {
        label: 'Total Tickets',
        value: kpis.total_tickets,
        icon: <ListChecks size={20} className="text-blue-600" />,
        color: '',
      },
      {
        label: 'Resolved',
        value: kpis.resolved_tickets,
        icon: <CheckCircle size={20} className="text-green-600" />,
        color: '',
      },
      {
        label: 'Avg Confidence',
        value: `${kpis.avg_confidence_pct}%`,
        icon: <TrendingUp size={20} className="text-purple-600" />,
        color: '',
      },
      {
        label: 'Escalation Rate',
        value: `${kpis.escalation_rate_pct}%`,
        icon: <Bell size={20} className="text-red-500" />,
        color: '',
      },
      {
        label: 'FTFR Estimate',
        value: `${kpis.ftfr_estimate_pct}%`,
        icon: <TrendingUp size={20} className="text-teal-600" />,
        color: '',
      },
    ]
    : []

  const ticketsByStatus = tickets.reduce<Record<string, ServiceTicket[]>>((acc, ticket) => {
    if (!acc[ticket.status]) acc[ticket.status] = []
    acc[ticket.status].push(ticket)
    return acc
  }, {})

  const activeTickets = tickets
    .filter((ticket) => ticket.status !== 'RESOLVED')
    .sort((a, b) => ticketFreshness(b) - ticketFreshness(a))

  const inProgressCount = ticketsByStatus.IN_PROGRESS?.length ?? 0
  const statusRank: Record<TicketStatus, number> = {
    PENDING_APPROVAL: 6,
    TRIAGING: 5,
    IN_PROGRESS: 4,
    APPROVED: 3,
    COLLECTING_EVIDENCE: 2,
    DRAFT: 1,
    RESOLVED: 0,
  }
  const priorityRank: Record<string, number> = { high: 3, medium: 2, low: 1 }
  const liveTargetTicket = [...activeTickets].sort((a, b) => {
    const scoreA = (statusRank[a.status] ?? 0) * 10 + (priorityRank[a.priority] ?? 0)
    const scoreB = (statusRank[b.status] ?? 0) * 10 + (priorityRank[b.priority] ?? 0)
    if (scoreA !== scoreB) return scoreB - scoreA
    return ticketFreshness(b) - ticketFreshness(a)
  })[0]

  const escalationTrend = overview?.escalations?.map((p) => p.value) ?? []
  const resolvedTrend = overview?.resolved_tickets?.map((p) => p.value) ?? []
  const confidenceTrend = overview?.confidence_pct?.map((p) => p.value) ?? []
  const approvalTrend = approvalSla?.points?.map((p) => p.avg_minutes) ?? []
  const avgApprovalMinutes = approvalSla?.points?.length
    ? Math.round(
        (approvalSla.points ?? []).reduce((sum, p) => sum + p.avg_minutes, 0) / approvalSla.points.length,
      )
    : 0

  const riskDist = overview?.risk_distribution ?? []
  const reasonCodes = (
    (hotspots?.top_reason_codes && hotspots.top_reason_codes.length > 0
      ? hotspots.top_reason_codes
      : overview?.reason_code_frequency ?? []) ?? []
  ).slice(0, 6)
  const locations = hotspots?.top_locations?.slice(0, 4) ?? []
  const agentRows =
    agentPerf?.agents && agentPerf.agents.length > 0 ? agentPerf.agents : overview?.agent_performance ?? []
  const workflowModes = overview?.workflow_mode_stats ?? []
  const totalModeRuns = workflowModes.reduce((sum, row) => sum + row.runs, 0)

  return (
    <div className="app-shell">
      <header className="page-header px-6">
        <div>
          <p className="text-xs text-slate-200">Supervisor Dashboard</p>
          <h1 className="text-xl font-bold">{user?.name}</h1>
        </div>
        <div className="flex items-center gap-4">
          {newAlerts.length > 0 && (
            <button
              onClick={() => navigate('/supervisor/escalations')}
              className="relative"
            >
              <Bell size={22} className="text-amber-300 animate-bounce" />
              <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-red-500 text-white text-xs flex items-center justify-center font-bold">
                {newAlerts.length}
              </span>
            </button>
          )}
          <ThemeToggle />
          <button
            onClick={() => { logout(); navigate('/login') }}
            className="text-slate-200 hover:text-white"
          >
            <LogOut size={20} />
          </button>
        </div>
      </header>

      <div className="content-reveal max-w-6xl mx-auto px-4 py-6 pb-24 space-y-6">
        {newAlerts.length > 0 && (
          <div className="rounded-xl border-2 border-red-400 bg-red-50 p-4 space-y-2">
            <h2 className="text-sm font-bold text-red-800 flex items-center gap-2">
              <Bell size={16} /> New Escalation Alert{newAlerts.length > 1 ? 's' : ''}
            </h2>
            {newAlerts.slice(0, 3).map((alert, i) => (
              <div key={i} className="flex items-center justify-between bg-white rounded-lg p-3 shadow-sm">
                <div>
                  <p className="text-xs font-mono text-gray-500">{alert.ticket_id}</p>
                  <p className="text-sm text-gray-800 line-clamp-1">{alert.issue_text}</p>
                  <div className="flex items-center gap-2 mt-1">
                    <RiskBadge level={alert.risk_level} size="sm" />
                    <span className="text-xs text-gray-500">
                      Confidence: {alert.confidence}%
                    </span>
                  </div>
                </div>
                <button
                  onClick={() => navigate('/supervisor/escalations')}
                  className="btn-danger text-xs px-3 py-1.5 ml-3"
                >
                  Review
                </button>
              </div>
            ))}
            <button
              onClick={() => setNewAlerts([])}
              className="text-xs text-red-600 underline"
            >
              Dismiss alerts
            </button>
          </div>
        )}

        {loading ? (
          <div className="text-center text-gray-400 text-sm py-8">Loading KPIs…</div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            {kpiCards.map((card) => (
              <div key={card.label} className={`bg-white rounded-xl border p-4 shadow-sm ${card.color}`}>
                <div className="flex items-center gap-2 mb-2">
                  {card.icon}
                  <span className="text-xs text-gray-500">{card.label}</span>
                </div>
                <p className="text-2xl font-bold text-gray-800">{card.value}</p>
              </div>
            ))}
          </div>
        )}

        <section className="rounded-2xl border border-slate-800 bg-gradient-to-br from-slate-950 to-slate-900 text-slate-100 p-5 shadow-2xl space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-[11px] uppercase tracking-[0.12em] text-slate-400">Command Center</p>
              <h2 className="text-lg font-semibold">AI Operations Intelligence</h2>
            </div>
            <div className="inline-flex rounded-lg border border-slate-700 overflow-hidden">
              {(['24h', '7d', '30d'] as const).map((w) => (
                <button
                  key={w}
                  onClick={() => setAnalyticsWindow(w)}
                  className={`px-3 py-1.5 text-xs font-semibold ${analyticsWindow === w ? 'bg-slate-200 text-slate-900' : 'bg-slate-900 text-slate-300 hover:bg-slate-800'}`}
                >
                  {w}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
            <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3">
              <p className="text-xs text-slate-300 font-semibold flex items-center gap-1"><ShieldAlert size={14} /> Escalations</p>
              <p className="text-2xl font-bold text-rose-300 mt-1">{escalationTrend.reduce((a, b) => a + b, 0)}</p>
              <Sparkline values={escalationTrend} color="#fb7185" />
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3">
              <p className="text-xs text-slate-300 font-semibold flex items-center gap-1"><TrendingUp size={14} /> Confidence Trend</p>
              <p className="text-2xl font-bold text-cyan-300 mt-1">
                {confidenceTrend.length ? Math.round(confidenceTrend[confidenceTrend.length - 1]) : 0}%
              </p>
              <Sparkline values={confidenceTrend} color="#22d3ee" />
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3">
              <p className="text-xs text-slate-300 font-semibold flex items-center gap-1"><Gauge size={14} /> Approval SLA</p>
              <p className="text-2xl font-bold text-amber-300 mt-1">{avgApprovalMinutes}m</p>
              <Sparkline values={approvalTrend} color="#fbbf24" />
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3">
              <p className="text-xs text-slate-300 font-semibold flex items-center gap-1"><Activity size={14} /> Resolved Throughput</p>
              <p className="text-2xl font-bold text-emerald-300 mt-1">{resolvedTrend.reduce((a, b) => a + b, 0)}</p>
              <Sparkline values={resolvedTrend} color="#4ade80" />
            </div>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-3 gap-3">
            <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-3 space-y-2">
              <p className="text-xs text-slate-300 font-semibold">Risk Distribution</p>
              {riskDist.length === 0 && <p className="text-xs text-slate-500">No risk distribution data yet.</p>}
              {riskDist.map((row) => {
                const max = Math.max(...riskDist.map((r) => r.count), 1)
                const width = Math.round((row.count / max) * 100)
                return (
                  <div key={row.name}>
                    <div className="flex justify-between text-xs text-slate-300">
                      <span className="uppercase">{row.name}</span>
                      <span>{row.count}</span>
                    </div>
                    <div className="mt-1 h-2 rounded-full bg-slate-800 overflow-hidden">
                      <div className="h-full rounded-full bg-violet-400" style={{ width: `${width}%` }} />
                    </div>
                  </div>
                )
              })}
            </div>

            <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-3 space-y-2">
              <p className="text-xs text-slate-300 font-semibold">Escalation Hotspots</p>
              {reasonCodes.length === 0 && <p className="text-xs text-slate-500">No escalation hotspots yet.</p>}
              {reasonCodes.map((row) => (
                <div key={row.name} className="flex items-center justify-between text-xs">
                  <span className="text-slate-300 font-mono truncate pr-2">{row.name}</span>
                  <span className="text-rose-300 font-semibold">{row.count}</span>
                </div>
              ))}
              {locations.length > 0 && (
                <>
                  <p className="text-[11px] uppercase tracking-wide text-slate-500 pt-2 border-t border-slate-800">Top Locations</p>
                  {locations.map((row) => (
                    <div key={row.name} className="flex items-center justify-between text-xs">
                      <span className="text-slate-300 truncate pr-2">{row.name}</span>
                      <span className="text-cyan-300 font-semibold">{row.count}</span>
                    </div>
                  ))}
                </>
              )}
            </div>

            <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-3 space-y-2">
              <p className="text-xs text-slate-300 font-semibold">Workflow Mode Mix</p>
              {workflowModes.length === 0 && <p className="text-xs text-slate-500">No workflow mode data yet.</p>}
              {workflowModes.map((mode) => {
                const pct = totalModeRuns > 0 ? Math.round((mode.runs / totalModeRuns) * 100) : 0
                return (
                  <div key={mode.source_mode}>
                    <div className="flex justify-between text-xs text-slate-300">
                      <span>{mode.source_mode.toUpperCase()}</span>
                      <span>{mode.runs} ({pct}%)</span>
                    </div>
                    <div className="mt-1 h-2 rounded-full bg-slate-800 overflow-hidden">
                      <div className="h-full rounded-full bg-cyan-400" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                )
              })}
            </div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-3">
            <p className="text-xs text-slate-300 font-semibold mb-2">Agent Performance (Latency)</p>
            {agentRows.length === 0 ? (
              <p className="text-xs text-slate-500">No agent latency data yet.</p>
            ) : (
              <div className="space-y-2">
                {agentRows.map((agent) => (
                  <div key={agent.agent_name} className="flex items-center justify-between gap-2 text-xs">
                    <span className="text-slate-200 font-mono">{agent.agent_name}</span>
                    <div className="text-right">
                      <p className="text-slate-300">runs: {agent.runs}</p>
                      <p className="text-slate-400">p50: {agent.p50_duration_ms ?? 0}ms · p95: {agent.p95_duration_ms ?? 0}ms</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
        <div className="bg-white rounded-xl border shadow-sm p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs uppercase tracking-[0.1em] text-gray-500">Live Ops Theater</p>
            <p className="text-sm text-gray-700 mt-1">
              {liveTargetTicket
                ? `Tracking candidate: ${liveTargetTicket.ticket_id}`
                : 'No active ticket selected yet'}
            </p>
            <p className="text-xs text-gray-500 mt-1">
              {lastLiveEventAt
                ? `Last event: ${new Date(lastLiveEventAt).toLocaleTimeString()}`
                : 'No live stage events received yet'}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs ${
                wsConnected ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'
              }`}
            >
              {wsConnected ? <Wifi size={12} /> : <WifiOff size={12} />}
              {wsConnected ? 'Connected' : 'Disconnected'}
            </span>
            <button
              onClick={() => {
                if (!liveTargetTicket) {
                  navigate('/supervisor/live')
                  return
                }
                navigate(`/supervisor/live?ticketId=${encodeURIComponent(liveTargetTicket.ticket_id)}&workflowId=${encodeURIComponent(liveTargetTicket.workflow_id)}`)
              }}
              className="btn-primary text-xs px-3 py-2"
            >
              <Activity size={14} />
              Open Live Theater
            </button>
          </div>
        </div>

        <div className="bg-white rounded-xl border shadow-sm overflow-hidden">
          <div className="flex items-center justify-between p-4 border-b">
            <div>
              <h2 className="text-sm font-semibold text-gray-800">Ticket Lifecycle</h2>
              <p className="text-xs text-gray-500 mt-0.5">
                Filed → AI triage → Supervisor approval (if needed) → Approved → In Progress → Resolved
              </p>
            </div>
            <span className="text-xs font-semibold text-gray-600">
              {activeTickets.length} active / {tickets.length} total
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7 gap-2 p-4">
            {LIFECYCLE_STAGES.map((stage) => {
              const count = ticketsByStatus[stage.status]?.length ?? 0
              const isAttention = stage.status === 'PENDING_APPROVAL' && count > 0
              const isLive = stage.status === 'IN_PROGRESS' && count > 0
              return (
                <div
                  key={stage.status}
                  className={`rounded-xl border p-3 transition ${
                    isAttention
                      ? 'border-amber-300 bg-amber-50'
                      : isLive
                      ? 'border-cyan-300 bg-cyan-50'
                      : 'border-gray-200 bg-gray-50/70'
                  }`}
                >
                  <p className="text-[11px] uppercase tracking-wide text-gray-500">{stage.label}</p>
                  <p className="text-2xl font-bold text-gray-800 mt-1">{count}</p>
                  <p className="text-[11px] text-gray-500 mt-1 leading-relaxed">{stage.help}</p>
                </div>
              )
            })}
          </div>
        </div>

        <div className="bg-white rounded-xl border shadow-sm">
          <div className="flex items-center justify-between p-4 border-b">
            <h2 className="text-sm font-semibold text-gray-800">
              Active Ticket Flow ({activeTickets.length})
            </h2>
            <span className="text-xs font-semibold px-2 py-1 rounded-full bg-cyan-50 text-cyan-700 border border-cyan-200">
              {inProgressCount} in progress
            </span>
          </div>
          {activeTickets.length === 0 ? (
            <div className="p-8 text-center text-gray-400 text-sm">
              <CheckCircle size={32} className="mx-auto text-green-300 mb-2" />
              No active tickets right now
            </div>
          ) : (
            <div className="divide-y">
              {activeTickets.slice(0, 8).map((ticket) => (
                <div key={ticket.ticket_id} className="p-4 flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-mono text-gray-400 truncate">{ticket.ticket_id}</p>
                    <p className="text-sm text-gray-800 line-clamp-2 mt-1">{ticket.issue_text}</p>
                    <p className="text-xs text-gray-500 mt-2 flex items-center gap-1">
                      <Clock3 size={12} />
                      {ticket.updated_at ? 'Updated' : 'Created'}{' '}
                      {new Date(ticket.updated_at ?? ticket.created_at).toLocaleString()}
                    </p>
                  </div>
                  <div className="flex-shrink-0 flex flex-col items-end gap-2">
                    <StatusBadge status={ticket.status} />
                    <span
                      className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                        ticket.priority === 'high'
                          ? 'bg-red-100 text-red-700'
                          : ticket.priority === 'medium'
                          ? 'bg-amber-100 text-amber-700'
                          : 'bg-gray-100 text-gray-600'
                      }`}
                    >
                      {ticket.priority.toUpperCase()}
                    </span>
                    {ticket.status === 'PENDING_APPROVAL' ? (
                      <button
                        onClick={() => navigate('/supervisor/escalations')}
                        className="text-xs text-amber-700 hover:text-amber-900 underline"
                      >
                        Review now
                      </button>
                    ) : (
                      <button
                        onClick={() => navigate('/supervisor/audit')}
                        className="text-xs text-blue-600 hover:text-blue-800 underline"
                      >
                        View audit
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white rounded-xl border shadow-sm">
          <div className="flex items-center justify-between p-4 border-b">
            <h2 className="text-sm font-semibold text-gray-700">
              Pending Approvals ({pending.length})
            </h2>
            <button
              onClick={() => navigate('/supervisor/escalations')}
              className="text-xs text-blue-600 hover:underline"
            >
              View All →
            </button>
          </div>
          {pending.length === 0 ? (
            <div className="p-8 text-center text-gray-400 text-sm">
              <CheckCircle size={32} className="mx-auto text-green-300 mb-2" />
              No pending approvals
            </div>
          ) : (
            <div className="divide-y">
              {pending.slice(0, 5).map((item) => {
                const triage = item.triage ?? null
                return (
                  <div key={item.log.id} className="p-4 flex items-start justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-mono text-gray-400 mb-1">{item.ticket?.ticket_id}</p>
                      <p className="text-sm text-gray-800 line-clamp-2">
                        {item.ticket?.issue_text ?? '—'}
                      </p>
                      {triage?.risk_level && (
                        <div className="flex items-center gap-2 mt-2">
                          <RiskBadge level={triage.risk_level} size="sm" />
                          {triage.confidence != null && (
                            <span className="text-xs text-gray-500">
                              {Math.round(triage.confidence * 100)}% confidence
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                    <button
                      onClick={() => navigate('/supervisor/escalations')}
                      className="btn-primary text-xs px-3 py-1.5 flex-shrink-0"
                    >
                      Review
                    </button>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <button
            onClick={() => navigate('/supervisor/escalations')}
            className="btn-secondary flex items-center gap-3 p-4 rounded-xl text-left"
          >
            <ListChecks size={24} className="text-amber-600" />
            <div>
              <p className="font-semibold text-gray-800">Escalation Queue</p>
              <p className="text-xs text-gray-500">Review and approve/deny pending decisions</p>
            </div>
          </button>
          <button
            onClick={() => navigate('/supervisor/audit')}
            className="btn-secondary flex items-center gap-3 p-4 rounded-xl text-left"
          >
            <FileText size={24} className="text-blue-600" />
            <div>
              <p className="font-semibold text-gray-800">Audit Log</p>
              <p className="text-xs text-gray-500">Full decision trail with export</p>
            </div>
          </button>
          <button
            onClick={() => navigate('/supervisor/live')}
            className="btn-secondary flex items-center gap-3 p-4 rounded-xl text-left"
          >
            <Activity size={24} className="text-cyan-600" />
            <div>
              <p className="font-semibold text-gray-800">Live Ops Theater</p>
              <p className="text-xs text-gray-500">Watch stage-by-stage workflow telemetry</p>
            </div>
          </button>
        </div>
      </div>
      <SupervisorTabBar />
    </div>
  )
}
