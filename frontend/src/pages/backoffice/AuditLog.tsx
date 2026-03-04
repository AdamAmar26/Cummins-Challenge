import { useEffect, useState, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronLeft, Download, Search, ChevronDown, ChevronUp } from 'lucide-react'
import { fetchLogs } from '../../services/api'
import { SupervisorTabBar } from '../../components/SupervisorTabBar'
import { SkeletonTable } from '../../components/Skeleton'
import type { DecisionLog } from '../../types'

const AGENT_NAMES = ['', 'KnowledgeAgent', 'EvidenceAgent', 'TriageAgent', 'EscalationAgent']
const STATUSES = ['', 'logged', 'pending_approval', 'approved', 'denied', 'info_requested']

function safeJsonFormat(raw: string): string {
  try {
    return JSON.stringify(JSON.parse(raw), null, 2)
  } catch {
    return raw ?? ''
  }
}

export default function AuditLog() {
  const navigate = useNavigate()
  const [logs, setLogs] = useState<DecisionLog[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [expanded, setExpanded] = useState<Set<number>>(new Set())
  const [filter, setFilter] = useState({
    agent_name: '',
    ticket_id: '',
    status: '',
  })
  const [offset, setOffset] = useState(0)
  const LIMIT = 50

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const result = await fetchLogs({
        agent_name: filter.agent_name || undefined,
        ticket_id: filter.ticket_id || undefined,
        status: filter.status || undefined,
        limit: LIMIT,
        offset,
      })
      setLogs(result.logs)
      setTotal(result.total)
    } catch {}
    setLoading(false)
  }, [filter, offset])

  useEffect(() => { load() }, [load])

  const toggleExpanded = (id: number) => {
    setExpanded((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const exportCSV = () => {
    const base = import.meta.env.VITE_API_URL ?? 'http://localhost:8000'
    window.open(`${base}/logs/export`, '_blank')
  }

  const agentColor: Record<string, string> = {
    KnowledgeAgent: 'bg-teal-100 text-teal-700',
    EvidenceAgent: 'bg-blue-100 text-blue-700',
    TriageAgent: 'bg-purple-100 text-purple-700',
    EscalationAgent: 'bg-amber-100 text-amber-700',
  }

  const statusColor: Record<string, string> = {
    logged: 'bg-gray-100 text-gray-600',
    pending_approval: 'bg-amber-100 text-amber-700 font-semibold',
    approved: 'bg-green-100 text-green-700',
    denied: 'bg-red-100 text-red-700',
    info_requested: 'bg-blue-100 text-blue-700',
  }

  return (
    <div className="app-shell">
      <header className="page-header px-6">
        <div className="flex items-center gap-4">
          <button onClick={() => navigate('/supervisor')} className="text-slate-200 hover:text-white">
            <ChevronLeft size={24} />
          </button>
          <div>
            <p className="text-xs text-slate-200">Back-Office</p>
            <h1 className="text-xl font-bold">Audit Log</h1>
          </div>
        </div>
        <button
          onClick={exportCSV}
          className="flex items-center gap-2 rounded-lg border border-white/20 bg-white/10 px-3 py-2 text-sm transition hover:bg-white/20"
        >
          <Download size={16} />
          Export CSV
        </button>
      </header>

      <div className="content-reveal max-w-5xl mx-auto px-4 py-6 pb-24 space-y-4">
        {/* Filters */}
        <div className="bg-white rounded-xl border p-4 shadow-sm">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="label">Agent</label>
              <select
                className="input-field"
                value={filter.agent_name}
                onChange={(e) => { setFilter((f) => ({ ...f, agent_name: e.target.value })); setOffset(0) }}
              >
                {AGENT_NAMES.map((n) => (
                  <option key={n} value={n}>{n || 'All Agents'}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Status</label>
              <select
                className="input-field"
                value={filter.status}
                onChange={(e) => { setFilter((f) => ({ ...f, status: e.target.value })); setOffset(0) }}
              >
                {STATUSES.map((s) => (
                  <option key={s} value={s}>{s || 'All Statuses'}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Ticket ID</label>
              <div className="relative">
                <Search size={14} className="absolute left-3 top-3 text-gray-400" />
                <input
                  className="input-field pl-8"
                  placeholder="Filter by ticket ID…"
                  value={filter.ticket_id}
                  onChange={(e) => { setFilter((f) => ({ ...f, ticket_id: e.target.value })); setOffset(0) }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Total count */}
        <div className="text-sm text-gray-500 px-1">
          {loading ? 'Loading audit log…' : `Showing ${logs.length} of ${total} decision log entries`}
        </div>

        {/* Log table */}
        {loading && <SkeletonTable rows={8} />}
        <div className="bg-white rounded-xl border shadow-sm overflow-hidden" style={{ display: loading ? 'none' : undefined }}>
          {logs.length === 0 && !loading && (
            <div className="p-10 text-center text-gray-400 text-sm">No log entries found</div>
          )}

          <div className="divide-y">
            {logs.map((log) => {
              const isExp = expanded.has(log.id)
              return (
                <div key={log.id}>
                  <button
                    onClick={() => toggleExpanded(log.id)}
                    className="w-full flex items-center gap-3 px-4 py-3 hover:bg-gray-50 transition text-left"
                  >
                    <span className="text-xs font-mono text-gray-400 w-8 flex-shrink-0">
                      #{log.id}
                    </span>
                    <span
                      className={`text-xs px-2 py-0.5 rounded-full flex-shrink-0 ${agentColor[log.agent_name] ?? 'bg-gray-100 text-gray-600'}`}
                    >
                      {log.agent_name}
                    </span>
                    <span className="text-xs font-mono text-gray-500 flex-shrink-0 hidden md:block">
                      {log.ticket_id?.slice(0, 13)}…
                    </span>
                    {log.confidence != null && (
                      <span className="text-xs text-gray-500 flex-shrink-0">
                        {Math.round(log.confidence * 100)}%
                      </span>
                    )}
                    <span
                      className={`text-xs px-2 py-0.5 rounded-full flex-shrink-0 ${statusColor[log.status] ?? 'bg-gray-100 text-gray-600'}`}
                    >
                      {log.status}
                    </span>
                    <span className="text-xs text-gray-400 ml-auto flex-shrink-0 hidden md:block">
                      {new Date(log.timestamp).toLocaleString()}
                    </span>
                    <span className="text-gray-400 flex-shrink-0">
                      {isExp ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                    </span>
                  </button>

                  {isExp && (
                    <div className="px-4 pb-4 pt-2 bg-gray-50 border-t space-y-3">
                      <div className="grid grid-cols-2 gap-3 text-xs">
                        <div>
                          <span className="text-gray-400">Workflow ID:</span>{' '}
                          <span className="font-mono">{log.workflow_id}</span>
                        </div>
                        <div>
                          <span className="text-gray-400">Ticket ID:</span>{' '}
                          <span className="font-mono">{log.ticket_id}</span>
                        </div>
                        <div>
                          <span className="text-gray-400">Agent version:</span>{' '}
                          {log.agent_version ?? 'v1'}
                        </div>
                        <div>
                          <span className="text-gray-400">Escalation:</span>{' '}
                          {log.escalation_required ? '✅ Yes' : '❌ No'}
                        </div>
                        {log.human_approver && (
                          <div>
                            <span className="text-gray-400">Approver:</span> {log.human_approver}
                          </div>
                        )}
                        {log.notes && (
                          <div className="col-span-2">
                            <span className="text-gray-400">Notes:</span> {log.notes}
                          </div>
                        )}
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div>
                          <p className="text-xs text-gray-400 mb-1">Input</p>
                          <pre className="text-xs bg-white rounded p-2 border overflow-auto max-h-40 text-gray-700">
                            {safeJsonFormat(log.input_json)}
                          </pre>
                        </div>
                        <div>
                          <p className="text-xs text-gray-400 mb-1">Output</p>
                          <pre className="text-xs bg-white rounded p-2 border overflow-auto max-h-40 text-gray-700">
                            {safeJsonFormat(log.output_json)}
                          </pre>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </div>

        {/* Pagination */}
        {total > LIMIT && (
          <div className="flex items-center justify-between">
            <button
              disabled={offset === 0}
              onClick={() => setOffset((o) => Math.max(0, o - LIMIT))}
              className="btn-secondary text-sm"
            >
              ← Previous
            </button>
            <span className="text-xs text-gray-500">
              Page {Math.floor(offset / LIMIT) + 1} of {Math.ceil(total / LIMIT)}
            </span>
            <button
              disabled={offset + LIMIT >= total}
              onClick={() => setOffset((o) => o + LIMIT)}
              className="btn-secondary text-sm"
            >
              Next →
            </button>
          </div>
        )}
      </div>
      <SupervisorTabBar />
    </div>
  )
}
