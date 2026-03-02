import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Plus, LogOut, RefreshCw, AlertTriangle, Clock, CheckCircle } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { SyncStatus } from '../../components/SyncStatus'
import { StatusBadge } from '../../components/StatusBadge'
import { RiskBadge } from '../../components/RiskBadge'
import { fetchTickets } from '../../services/api'
import type { ServiceTicket } from '../../types'

export default function FieldDashboard() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [tickets, setTickets] = useState<ServiceTicket[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = async () => {
    setLoading(true)
    setError(null)
    try {
      const data = await fetchTickets({ limit: 50 })
      setTickets(data)
    } catch {
      setError('Could not load tickets — check server connection')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  const activeTickets = tickets.filter((t) => t.status !== 'RESOLVED')
  const pending = tickets.filter((t) => t.status === 'PENDING_APPROVAL')

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="page-header">
        <div>
          <p className="text-xs text-blue-200">Field Tech</p>
          <h1 className="text-lg font-bold">{user?.name}</h1>
        </div>
        <div className="flex items-center gap-3">
          <SyncStatus />
          <button
            onClick={() => { logout(); navigate('/login') }}
            className="text-blue-200 hover:text-white transition"
          >
            <LogOut size={18} />
          </button>
        </div>
      </header>

      <main className="max-w-lg mx-auto px-4 py-6 space-y-5">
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
          <Plus size={20} />
          Report New Issue
        </button>

        {/* Ticket list */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-gray-700 uppercase tracking-wide">
              My Tickets
            </h2>
            <button onClick={load} className="text-gray-400 hover:text-gray-600 transition">
              <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
            </button>
          </div>

          {error && (
            <div className="card border-red-200 bg-red-50">
              <p className="text-sm text-red-700 flex items-center gap-2">
                <AlertTriangle size={16} /> {error}
              </p>
            </div>
          )}

          {loading && !error && (
            <div className="text-center py-8 text-gray-400 text-sm">Loading tickets…</div>
          )}

          {!loading && tickets.length === 0 && !error && (
            <div className="card text-center py-8">
              <CheckCircle size={32} className="mx-auto text-gray-300 mb-2" />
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
                  <Clock size={12} />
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
