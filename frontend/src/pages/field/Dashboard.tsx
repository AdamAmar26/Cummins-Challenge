import { useEffect, useState, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { Plus, LogOut, RefreshCw, AlertTriangle, Clock, CheckCircle } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { useOnlineStatus } from '../../hooks/useOnlineStatus'
import { SyncStatus } from '../../components/SyncStatus'
import { StatusBadge } from '../../components/StatusBadge'
import { RiskBadge } from '../../components/RiskBadge'
import { fetchTickets } from '../../services/api'
import { db } from '../../services/offlineDb'
import type { ServiceTicket } from '../../types'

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
      // Offline — show IndexedDB tickets only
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

    // Online — fetch from server, then merge any unsynced local tickets
    setOfflineOnly(false)
    try {
      const serverTickets = await fetchTickets({ limit: 50 })
      const serverIds = new Set(serverTickets.map((t) => t.ticket_id))

      // Get locally created tickets not yet on server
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
      // If API fails while technically online, fall back to IndexedDB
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

  return (
    <div className="app-shell">
      {/* Header */}
      <header className="page-header">
        <div>
          <p className="text-xs text-slate-200">Field Tech</p>
          <h1 className="text-lg font-bold">{user?.name}</h1>
        </div>
        <div className="flex items-center gap-3">
          <SyncStatus />
          <button
            onClick={() => { logout(); navigate('/login') }}
            aria-label="Log out"
            className="text-slate-200 hover:text-white transition"
          >
            <LogOut size={18} aria-hidden="true" />
          </button>
        </div>
      </header>

      <main className="content-reveal max-w-lg mx-auto px-4 py-6 space-y-5">
        {offlineOnly && (
          <div className="rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-xs text-amber-700">
            Offline mode — showing locally saved tickets. Changes will sync when connectivity is restored.
          </div>
        )}

        {/* Quick stats */}
        <div className="grid grid-cols-3 gap-3">
          <div className="card text-center">
            <p className="text-2xl font-bold text-blue-700">{activeTickets.length}</p>
            <p className="text-xs text-gray-500 mt-0.5">Active</p>
          </div>
          <div className="card text-center">
            <p className="text-2xl font-bold text-amber-600">{pending.length}</p>
            <p className="text-xs text-gray-500 mt-0.5">Pending</p>
          </div>
          <div className="card text-center">
            <p className="text-2xl font-bold text-green-600">
              {tickets.filter((t) => t.status === 'RESOLVED').length}
            </p>
            <p className="text-xs text-gray-500 mt-0.5">Resolved</p>
          </div>
        </div>

        {/* New ticket button */}
        <button
          onClick={() => navigate('/field/new')}
          className="btn-primary w-full py-3 text-base"
        >
          <Plus size={20} aria-hidden="true" />
          Report New Issue
        </button>

        {/* Ticket list */}
        <div className="space-y-3">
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

          {loading && !error && (
            <div className="text-center py-8 text-gray-400 text-sm">Loading tickets…</div>
          )}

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
        </div>
      </main>
    </div>
  )
}
