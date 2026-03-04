import { useEffect, useState, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Plus,
  LogOut,
  RefreshCw,
  AlertTriangle,
  Clock,
  CheckCircle,
  TrendingUp,
  Gauge,
  BarChart3,
} from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { useOnlineStatus } from '../../hooks/useOnlineStatus'
import { SyncStatus } from '../../components/SyncStatus'
import { StatusBadge } from '../../components/StatusBadge'
import { SkeletonDashboard } from '../../components/Skeleton'
import { ThemeToggle } from '../../components/ThemeToggle'
import { fetchTickets } from '../../services/api'
import { db } from '../../services/offlineDb'
import type { ServiceTicket, TicketStatus } from '../../types'

const STATUS_LABEL: Record<TicketStatus, string> = {
  DRAFT: 'Filed',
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
  const day = startOfDay(input)
  return day.toISOString().slice(0, 10)
}

function parseEvidence(ticket: ServiceTicket): Record<string, unknown> {
  try {
    return JSON.parse(ticket.evidence_json || '{}') as Record<string, unknown>
  } catch {
    return {}
  }
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value))
}

function Sparkline({ values, color }: { values: number[]; color: string }) {
  if (values.length === 0) {
    return <div className="h-10 rounded bg-slate-100/70" />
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

export default function FieldDashboard() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const isOnline = useOnlineStatus()
  const [tickets, setTickets] = useState<ServiceTicket[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [offlineOnly, setOfflineOnly] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)

    if (!isOnline) {
      try {
        const localTickets = await db.tickets.toArray()
        const mapped: ServiceTicket[] = localTickets.map((lt) => ({
          ticket_id: lt.ticket_id,
          workflow_id: lt.workflow_id ?? '',
          status: (lt.status ?? 'DRAFT') as ServiceTicket['status'],
          priority: (lt.priority ?? 'medium') as ServiceTicket['priority'],
          issue_text: lt.issue_text,
          location_context: lt.location_context ?? undefined,
          assigned_tech: lt.assigned_tech ?? undefined,
          assigned_supervisor: undefined,
          evidence_json: JSON.stringify(lt.evidence ?? {}),
          offline_created: true,
          created_at: lt.created_at ?? new Date().toISOString(),
          updated_at: undefined,
          synced_at: undefined,
        }))
        setTickets(mapped)
        setOfflineOnly(true)
      } catch {
        setError('Could not load offline tickets')
      } finally {
        setLoading(false)
      }
      return
    }

    setOfflineOnly(false)
    try {
      const serverTickets = await fetchTickets({ limit: 100 })
      const serverIds = new Set(serverTickets.map((t) => t.ticket_id))

      const localTickets = await db.tickets.toArray()
      const unsyncedLocal: ServiceTicket[] = localTickets
        .filter((lt) => !serverIds.has(lt.ticket_id))
        .map((lt) => ({
          ticket_id: lt.ticket_id,
          workflow_id: lt.workflow_id ?? '',
          status: (lt.status ?? 'DRAFT') as ServiceTicket['status'],
          priority: (lt.priority ?? 'medium') as ServiceTicket['priority'],
          issue_text: lt.issue_text,
          location_context: lt.location_context ?? undefined,
          assigned_tech: lt.assigned_tech ?? undefined,
          assigned_supervisor: undefined,
          evidence_json: JSON.stringify(lt.evidence ?? {}),
          offline_created: true,
          created_at: lt.created_at ?? new Date().toISOString(),
          updated_at: undefined,
          synced_at: undefined,
        }))

      setTickets([...unsyncedLocal, ...serverTickets])
    } catch {
      try {
        const localTickets = await db.tickets.toArray()
        const mapped: ServiceTicket[] = localTickets.map((lt) => ({
          ticket_id: lt.ticket_id,
          workflow_id: lt.workflow_id ?? '',
          status: (lt.status ?? 'DRAFT') as ServiceTicket['status'],
          priority: (lt.priority ?? 'medium') as ServiceTicket['priority'],
          issue_text: lt.issue_text,
          location_context: lt.location_context ?? undefined,
          assigned_tech: lt.assigned_tech ?? undefined,
          assigned_supervisor: undefined,
          evidence_json: JSON.stringify(lt.evidence ?? {}),
          offline_created: true,
          created_at: lt.created_at ?? new Date().toISOString(),
          updated_at: undefined,
          synced_at: undefined,
        }))
        setTickets(mapped)
        setError('Server unavailable — showing locally saved tickets')
        setOfflineOnly(true)
      } catch {
        setError('Could not load tickets — check server connection')
      }
    } finally {
      setLoading(false)
    }
  }, [isOnline])

  useEffect(() => { load() }, [load])

  const activeTickets = tickets.filter((t) => t.status !== 'RESOLVED')
  const pending = tickets.filter((t) => t.status === 'PENDING_APPROVAL')
  const resolvedTickets = tickets.filter((t) => t.status === 'RESOLVED')
  const inProgress = tickets.filter((t) => t.status === 'IN_PROGRESS')
  const highPriorityActive = activeTickets.filter((t) => t.priority === 'high').length

  const now = new Date()
  const todayKey = toDayKey(now)
  const createdToday = tickets.filter((t) => toDayKey(new Date(t.created_at)) === todayKey).length
  const resolvedToday = resolvedTickets.filter((t) => {
    const ts = t.updated_at ?? t.created_at
    return toDayKey(new Date(ts)) === todayKey
  }).length

  const avgActiveAgeHours = activeTickets.length > 0
    ? Math.round(
      activeTickets.reduce((sum, ticket) => {
        const created = new Date(ticket.created_at).getTime()
        const ageHrs = (Date.now() - created) / (1000 * 60 * 60)
        return sum + ageHrs
      }, 0) / activeTickets.length,
    )
    : 0

  const evidenceCompletenessPct = (() => {
    if (tickets.length === 0) return 0
    const totalFields = tickets.reduce((sum, ticket) => sum + Object.keys(parseEvidence(ticket)).length, 0)
    const avgFields = totalFields / tickets.length
    return Math.round(clamp((avgFields / 12) * 100, 0, 100))
  })()

  const statusCounts = (Object.keys(STATUS_LABEL) as TicketStatus[]).map((status) => ({
    status,
    count: tickets.filter((t) => t.status === status).length,
  }))

  const priorityCounts = {
    high: tickets.filter((t) => t.priority === 'high').length,
    medium: tickets.filter((t) => t.priority === 'medium').length,
    low: tickets.filter((t) => t.priority === 'low').length,
  }

  const trendDays = Array.from({ length: 7 }, (_, i) => {
    const day = new Date(now)
    day.setDate(now.getDate() - (6 - i))
    return day
  })

  const createdByDay: Record<string, number> = {}
  const resolvedByDay: Record<string, number> = {}

  for (const ticket of tickets) {
    const key = toDayKey(new Date(ticket.created_at))
    createdByDay[key] = (createdByDay[key] ?? 0) + 1
    if (ticket.status === 'RESOLVED') {
      const resolvedKey = toDayKey(new Date(ticket.updated_at ?? ticket.created_at))
      resolvedByDay[resolvedKey] = (resolvedByDay[resolvedKey] ?? 0) + 1
    }
  }

  const createdTrend = trendDays.map((d) => createdByDay[toDayKey(d)] ?? 0)
  const resolvedTrend = trendDays.map((d) => resolvedByDay[toDayKey(d)] ?? 0)
  const trendLabels = trendDays.map((d) => d.toLocaleDateString(undefined, { weekday: 'short' }))

  return (
    <div className="app-shell">
      <header className="page-header">
        <div>
          <p className="text-xs text-slate-200">Field Operations</p>
          <h1 className="text-lg font-bold">{user?.name}</h1>
        </div>
        <div className="flex items-center gap-3">
          <SyncStatus />
          <ThemeToggle />
          <button
            onClick={() => { logout(); navigate('/login') }}
            aria-label="Log out"
            className="text-slate-200 hover:text-white transition"
          >
            <LogOut size={18} aria-hidden="true" />
          </button>
        </div>
      </header>

      <main className="content-reveal max-w-6xl mx-auto px-4 py-6 space-y-5">
        {offlineOnly && (
          <div className="rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-xs text-amber-700">
            Offline mode — showing locally saved tickets. Changes will sync when connectivity is restored.
          </div>
        )}

        <section className="rounded-2xl border border-slate-800 bg-gradient-to-br from-slate-950 to-slate-900 text-slate-100 p-5 shadow-2xl">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <p className="text-[11px] uppercase tracking-[0.12em] text-slate-400">Operations Pulse</p>
              <h2 className="text-lg font-semibold">Live Service Performance</h2>
            </div>
            <button
              onClick={load}
              aria-label="Refresh dashboard"
              className="inline-flex items-center gap-2 rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-200 hover:bg-slate-800"
            >
              <RefreshCw size={13} className={loading ? 'animate-spin' : ''} /> Refresh
            </button>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
            <div className="rounded-xl border border-slate-800/80 bg-slate-900/70 p-3">
              <p className="text-[11px] text-slate-400 uppercase tracking-wide">Active</p>
              <p className="text-2xl font-bold text-cyan-300 mt-1">{activeTickets.length}</p>
            </div>
            <div className="rounded-xl border border-slate-800/80 bg-slate-900/70 p-3">
              <p className="text-[11px] text-slate-400 uppercase tracking-wide">In Progress</p>
              <p className="text-2xl font-bold text-emerald-300 mt-1">{inProgress.length}</p>
            </div>
            <div className="rounded-xl border border-slate-800/80 bg-slate-900/70 p-3">
              <p className="text-[11px] text-slate-400 uppercase tracking-wide">High Priority</p>
              <p className="text-2xl font-bold text-rose-300 mt-1">{highPriorityActive}</p>
            </div>
            <div className="rounded-xl border border-slate-800/80 bg-slate-900/70 p-3">
              <p className="text-[11px] text-slate-400 uppercase tracking-wide">Evidence Quality</p>
              <p className="text-2xl font-bold text-amber-300 mt-1">{evidenceCompletenessPct}%</p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
            <div className="rounded-xl border border-slate-800/80 bg-slate-900/60 p-3">
              <div className="flex items-center justify-between mb-2">
                <p className="text-xs text-slate-300 font-semibold flex items-center gap-1">
                  <TrendingUp size={14} /> Tickets Created (7d)
                </p>
                <span className="text-[11px] text-slate-400">{createdToday} today</span>
              </div>
              <Sparkline values={createdTrend} color="#38bdf8" />
              <div className="mt-1 flex justify-between text-[10px] text-slate-500">
                {trendLabels.map((label) => <span key={label}>{label}</span>)}
              </div>
            </div>
            <div className="rounded-xl border border-slate-800/80 bg-slate-900/60 p-3">
              <div className="flex items-center justify-between mb-2">
                <p className="text-xs text-slate-300 font-semibold flex items-center gap-1">
                  <CheckCircle size={14} /> Tickets Resolved (7d)
                </p>
                <span className="text-[11px] text-slate-400">{resolvedToday} today</span>
              </div>
              <Sparkline values={resolvedTrend} color="#4ade80" />
              <div className="mt-1 flex justify-between text-[10px] text-slate-500">
                {trendLabels.map((label) => <span key={label}>{label}</span>)}
              </div>
            </div>
            <div className="rounded-xl border border-slate-800/80 bg-slate-900/60 p-3 space-y-2">
              <p className="text-xs text-slate-300 font-semibold flex items-center gap-1">
                <Gauge size={14} /> Operational Tempo
              </p>
              <div className="flex items-end justify-between">
                <div>
                  <p className="text-[11px] text-slate-400">Average active ticket age</p>
                  <p className="text-xl font-bold text-violet-300">{avgActiveAgeHours}h</p>
                </div>
                <div className="text-right">
                  <p className="text-[11px] text-slate-400">Pending approvals</p>
                  <p className="text-xl font-bold text-amber-300">{pending.length}</p>
                </div>
              </div>
              <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-cyan-400 via-violet-400 to-amber-300"
                  style={{ width: `${evidenceCompletenessPct}%` }}
                />
              </div>
            </div>
          </div>
        </section>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div className="card text-center">
            <p className="text-2xl font-bold text-blue-700">{activeTickets.length}</p>
            <p className="text-xs text-gray-500 mt-0.5">Active</p>
          </div>
          <div className="card text-center">
            <p className="text-2xl font-bold text-amber-600">{pending.length}</p>
            <p className="text-xs text-gray-500 mt-0.5">Pending</p>
          </div>
          <div className="card text-center">
            <p className="text-2xl font-bold text-green-600">{resolvedTickets.length}</p>
            <p className="text-xs text-gray-500 mt-0.5">Resolved</p>
          </div>
          <div className="card text-center">
            <p className="text-2xl font-bold text-rose-600">{highPriorityActive}</p>
            <p className="text-xs text-gray-500 mt-0.5">High Priority</p>
          </div>
        </div>

        <button
          onClick={() => navigate('/field/new')}
          className="btn-primary w-full py-3 text-base"
        >
          <Plus size={20} aria-hidden="true" />
          Report New Issue
        </button>

        <div className="grid grid-cols-1 xl:grid-cols-[1.1fr_1.7fr] gap-4">
          <section className="card space-y-3">
            <h2 className="text-sm font-semibold text-gray-700 uppercase tracking-wide flex items-center gap-2">
              <BarChart3 size={16} /> Workflow Distribution
            </h2>
            {statusCounts.map((entry) => {
              const pct = tickets.length > 0 ? Math.round((entry.count / tickets.length) * 100) : 0
              return (
                <div key={entry.status}>
                  <div className="flex items-center justify-between text-xs text-gray-600">
                    <span>{STATUS_LABEL[entry.status]}</span>
                    <span>{entry.count} ({pct}%)</span>
                  </div>
                  <div className="mt-1 h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-slate-500"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              )
            })}

            <div className="pt-2 border-t space-y-2">
              <p className="text-xs text-gray-600 font-semibold">Priority Load</p>
              <div className="space-y-1 text-xs">
                <p className="flex justify-between"><span className="text-rose-700">High</span><span>{priorityCounts.high}</span></p>
                <p className="flex justify-between"><span className="text-amber-700">Medium</span><span>{priorityCounts.medium}</span></p>
                <p className="flex justify-between"><span className="text-emerald-700">Low</span><span>{priorityCounts.low}</span></p>
              </div>
            </div>
          </section>

          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-gray-700 uppercase tracking-wide">
                My Tickets
              </h2>
              <button
                onClick={load}
                aria-label="Refresh tickets"
                className="text-gray-400 hover:text-gray-600 transition"
              >
                <RefreshCw size={16} className={loading ? 'animate-spin' : ''} aria-hidden="true" />
              </button>
            </div>

            {error && (
              <div className="card border-red-200 bg-red-50">
                <p className="text-sm text-red-700 flex items-center gap-2">
                  <AlertTriangle size={16} aria-hidden="true" /> {error}
                </p>
              </div>
            )}

            {loading && !error && <SkeletonDashboard />}

            {!loading && tickets.length === 0 && !error && (
              <div className="card text-center py-8">
                <CheckCircle size={32} className="mx-auto text-gray-300 mb-2" aria-hidden="true" />
                <p className="text-gray-500 text-sm">No active tickets. Great work!</p>
              </div>
            )}

            {tickets.map((ticket) => (
              <button
                key={ticket.ticket_id}
                onClick={() => navigate(`/field/ticket/${ticket.ticket_id}`)}
                className="card w-full text-left hover:border-blue-300 hover:shadow-md transition-all"
              >
                <div className="flex items-start justify-between gap-2 mb-2">
                  <span className="text-xs font-mono text-gray-400">{ticket.ticket_id}</span>
                  <StatusBadge status={ticket.status} />
                </div>
                <p className="text-sm font-medium text-gray-800 line-clamp-2 mb-3">
                  {ticket.issue_text}
                </p>
                <div className="flex items-center justify-between">
                  <span className="text-xs text-gray-400 flex items-center gap-1">
                    <Clock size={12} aria-hidden="true" />
                    {new Date(ticket.created_at).toLocaleDateString()}
                  </span>
                  <span
                    className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
                      ticket.priority === 'high'
                        ? 'bg-red-100 text-red-700'
                        : ticket.priority === 'medium'
                        ? 'bg-amber-100 text-amber-700'
                        : 'bg-gray-100 text-gray-600'
                    }`}
                  >
                    {ticket.priority?.toUpperCase()}
                  </span>
                </div>
                {ticket.offline_created && (
                  <p className="mt-1 text-xs text-amber-600">⚡ Created offline</p>
                )}
              </button>
            ))}
          </section>
        </div>

        <section className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div className="rounded-xl border bg-white/80 px-3 py-2">
            <p className="text-[11px] uppercase tracking-wide text-gray-500">Throughput Today</p>
            <p className="text-xl font-bold text-slate-800">{createdToday}</p>
            <p className="text-xs text-gray-500">Tickets opened</p>
          </div>
          <div className="rounded-xl border bg-white/80 px-3 py-2">
            <p className="text-[11px] uppercase tracking-wide text-gray-500">Resolved Today</p>
            <p className="text-xl font-bold text-emerald-700">{resolvedToday}</p>
            <p className="text-xs text-gray-500">Tickets closed</p>
          </div>
          <div className="rounded-xl border bg-white/80 px-3 py-2">
            <p className="text-[11px] uppercase tracking-wide text-gray-500">Escalation Exposure</p>
            <p className="text-xl font-bold text-amber-700">
              {tickets.length ? Math.round((pending.length / tickets.length) * 100) : 0}%
            </p>
            <p className="text-xs text-gray-500">Pending approval share</p>
          </div>
          <div className="rounded-xl border bg-white/80 px-3 py-2">
            <p className="text-[11px] uppercase tracking-wide text-gray-500">Readiness Index</p>
            <p className="text-xl font-bold text-violet-700">{Math.max(0, 100 - pending.length * 8)}%</p>
            <p className="text-xs text-gray-500">Derived from queue pressure</p>
          </div>
        </section>
      </main>
    </div>
  )
}
