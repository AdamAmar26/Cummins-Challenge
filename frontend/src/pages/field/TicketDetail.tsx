import { useEffect, useState } from 'react'
import { useParams, useLocation, useNavigate } from 'react-router-dom'
import { ChevronLeft, AlertTriangle, CheckSquare, Square, ShieldAlert, Clock, RefreshCw } from 'lucide-react'
import { fetchTicketDetail } from '../../services/api'
import { ConfidenceMeter } from '../../components/ConfidenceMeter'
import { RiskBadge } from '../../components/RiskBadge'
import { StatusBadge } from '../../components/StatusBadge'
import type { TicketDetail, WorkflowResult, DecisionLog } from '../../types'

export default function TicketDetail() {
  const { ticketId } = useParams<{ ticketId: string }>()
  const location = useLocation()
  const navigate = useNavigate()

  const [detail, setDetail] = useState<TicketDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [fetchError, setFetchError] = useState<string | null>(null)
  const [completedSteps, setCompletedSteps] = useState<Set<number>>(new Set())

  // Workflow result may be passed via navigation state (fresh analysis)
  const passedResult = location.state?.result as WorkflowResult | undefined

  useEffect(() => {
    if (!ticketId) return
    setFetchError(null)
    fetchTicketDetail(ticketId)
      .then(setDetail)
      .catch(() => setFetchError('Could not load ticket details. Check your connection.'))
      .finally(() => setLoading(false))
  }, [ticketId])

  const toggleStep = (idx: number) => {
    setCompletedSteps((prev) => {
      const next = new Set(prev)
      if (next.has(idx)) next.delete(idx)
      else next.add(idx)
      return next
    })
  }

  // Find most recent triage log
  const getTriageResult = (): WorkflowResult | null => {
    if (passedResult) return passedResult
    if (!detail) return null
    const triageLogs = detail.decision_logs.filter(
      (l) => l.agent_name === 'TriageAgent',
    )
    if (triageLogs.length === 0) return null
    const latest = triageLogs[triageLogs.length - 1]
    try {
      const triage = JSON.parse(latest.output_json)
      return { evidence: null, triage, escalation: { escalation_required: false, reason_codes: [], required_role: 'none', approval_required_for_actions: [] }, status: '', next_action: '' }
    } catch {
      return null
    }
  }

  const result = getTriageResult()
  const ticket = detail?.ticket
  const approvals = detail?.approvals ?? []

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <p className="text-gray-400 text-sm animate-pulse">Loading ticket…</p>
      </div>
    )
  }

  if (fetchError && !passedResult) {
    return (
      <div className="min-h-screen bg-gray-50">
        <header className="page-header">
          <button onClick={() => navigate('/field')} className="text-blue-200 hover:text-white">
            <ChevronLeft size={24} />
          </button>
          <h1 className="text-lg font-bold">Ticket Detail</h1>
          <div className="w-6" />
        </header>
        <div className="max-w-lg mx-auto px-4 py-8">
          <div className="card border-red-200 bg-red-50 text-center py-8">
            <AlertTriangle size={32} className="mx-auto text-red-400 mb-3" />
            <p className="text-sm text-red-700 font-medium">{fetchError}</p>
            <button
              onClick={() => {
                setLoading(true)
                setFetchError(null)
                if (ticketId) {
                  fetchTicketDetail(ticketId)
                    .then(setDetail)
                    .catch(() => setFetchError('Could not load ticket details. Check your connection.'))
                    .finally(() => setLoading(false))
                }
              }}
              className="btn-secondary mt-4 inline-flex items-center gap-2"
            >
              <RefreshCw size={14} /> Retry
            </button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="page-header">
        <button onClick={() => navigate('/field')} className="text-blue-200 hover:text-white">
          <ChevronLeft size={24} />
        </button>
        <div className="text-center">
          <p className="text-xs text-blue-200">Ticket Detail</p>
          <h1 className="text-sm font-bold font-mono">{ticketId}</h1>
        </div>
        <div className="w-6" />
      </header>

      <main className="max-w-lg mx-auto px-4 py-5 space-y-4">
        {/* Status + priority */}
        {ticket && (
          <div className="card flex items-start justify-between gap-3">
            <div>
              <p className="text-xs text-gray-500 mb-1">Status</p>
              <StatusBadge status={ticket.status} />
            </div>
            <div className="text-right">
              <p className="text-xs text-gray-500 mb-1">Priority</p>
              <span
                className={`text-sm font-bold capitalize ${
                  ticket.priority === 'high' ? 'text-red-600' : ticket.priority === 'medium' ? 'text-amber-600' : 'text-green-600'
                }`}
              >
                {ticket.priority}
              </span>
            </div>
          </div>
        )}

        {/* Issue */}
        <div className="card">
          <h2 className="text-xs text-gray-500 uppercase tracking-wide mb-2">Issue Reported</h2>
          <p className="text-sm text-gray-800 leading-relaxed">
            {ticket?.issue_text ?? passedResult?.triage?.suspected_root_causes?.[0] ?? '—'}
          </p>
          {ticket?.location_context && (
            <p className="text-xs text-gray-400 mt-2">📍 {ticket.location_context}</p>
          )}
        </div>

        {/* Triage results */}
        {result?.triage && (
          <>
            {/* Risk + Confidence */}
            <div className="card space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-gray-700">AI Triage Result</h2>
                <RiskBadge level={result.triage.risk_level} size="sm" />
              </div>
              <ConfidenceMeter confidence={result.triage.confidence} />
            </div>

            {/* Root causes */}
            <div className="card">
              <h2 className="text-xs text-gray-500 uppercase tracking-wide mb-3">
                Suspected Root Causes
              </h2>
              <ol className="space-y-2">
                {result.triage.suspected_root_causes.map((cause, i) => (
                  <li key={i} className="flex items-start gap-2 text-sm text-gray-700">
                    <span className="flex-shrink-0 w-5 h-5 rounded-full bg-blue-100 text-blue-700 text-xs font-bold flex items-center justify-center">
                      {i + 1}
                    </span>
                    {cause}
                  </li>
                ))}
              </ol>
            </div>

            {/* Recommended steps as checklist */}
            <div className="card">
              <h2 className="text-xs text-gray-500 uppercase tracking-wide mb-3">
                Recommended Steps
              </h2>
              <div className="space-y-2">
                {result.triage.recommended_next_steps.map((step, i) => (
                  <button
                    key={i}
                    onClick={() => toggleStep(i)}
                    className="w-full flex items-start gap-2 text-left text-sm text-gray-700 hover:bg-gray-50 rounded-lg p-1.5 transition"
                  >
                    {completedSteps.has(i) ? (
                      <CheckSquare size={18} className="flex-shrink-0 text-green-600 mt-0.5" />
                    ) : (
                      <Square size={18} className="flex-shrink-0 text-gray-400 mt-0.5" />
                    )}
                    <span className={completedSteps.has(i) ? 'line-through text-gray-400' : ''}>
                      {step}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* Safety notes */}
            {result.triage.safety_notes.length > 0 && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 space-y-2">
                <h2 className="text-sm font-semibold text-amber-800 flex items-center gap-2">
                  <AlertTriangle size={16} /> Safety Notes
                </h2>
                <ul className="space-y-1">
                  {result.triage.safety_notes.map((note, i) => (
                    <li key={i} className="text-xs text-amber-800">• {note}</li>
                  ))}
                </ul>
              </div>
            )}

            {/* Evidence suggestions */}
            {result.evidence && result.evidence.missing_evidence.length > 0 && (
              <div className="card">
                <h2 className="text-xs text-gray-500 uppercase tracking-wide mb-3">
                  Evidence Still Needed
                </h2>
                <div className="flex flex-wrap gap-2">
                  {result.evidence.missing_evidence.map((e, i) => (
                    <span key={i} className="bg-blue-50 text-blue-700 text-xs px-2 py-1 rounded-full border border-blue-200">
                      {e.replace(/_/g, ' ')}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Escalation required notice */}
            {result.escalation?.escalation_required && (
              <div className="rounded-xl border border-red-200 bg-red-50 p-4">
                <div className="flex items-center gap-2 mb-2">
                  <ShieldAlert size={18} className="text-red-600" />
                  <h2 className="text-sm font-bold text-red-800">Supervisor Approval Required</h2>
                </div>
                <div className="flex flex-wrap gap-1 mb-2">
                  {result.escalation.reason_codes.map((code) => (
                    <span key={code} className="bg-red-100 text-red-800 text-xs px-2 py-0.5 rounded-full font-mono">
                      {code}
                    </span>
                  ))}
                </div>
                <button
                  onClick={() =>
                    navigate(`/field/ticket/${ticketId}/wait`, { state: { result } })
                  }
                  className="btn-danger w-full mt-1"
                >
                  View Escalation Status
                </button>
              </div>
            )}
          </>
        )}

        {/* Approvals */}
        {approvals.length > 0 && (
          <div className="card">
            <h2 className="text-xs text-gray-500 uppercase tracking-wide mb-3">
              Approval History
            </h2>
            {approvals.map((a) => (
              <div key={a.id} className="border-l-4 border-green-400 pl-3 py-1">
                <p className="text-sm font-semibold text-gray-700">
                  {a.action.toUpperCase()} — {a.supervisor_name}
                </p>
                {a.notes && <p className="text-xs text-gray-500">{a.notes}</p>}
                <p className="text-xs text-gray-400 flex items-center gap-1 mt-1">
                  <Clock size={10} />
                  {new Date(a.created_at).toLocaleString()}
                </p>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  )
}
