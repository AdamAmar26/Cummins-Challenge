import { useEffect, useState, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronLeft, CheckCircle, XCircle, HelpCircle, ChevronDown, ChevronUp } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { fetchPendingApprovals, submitApproval } from '../../services/api'
import { RiskBadge } from '../../components/RiskBadge'
import { ConfidenceMeter } from '../../components/ConfidenceMeter'
import { SupervisorTabBar } from '../../components/SupervisorTabBar'
import { SkeletonCard } from '../../components/Skeleton'
import type { PendingApprovalView, ApprovalAction } from '../../types'

interface ApprovalState {
  [logId: number]: {
    action: ApprovalAction | null
    notes: string
    submitting: boolean
    done: boolean
  }
}

export default function EscalationQueue() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const [items, setItems] = useState<PendingApprovalView[]>([])
  const [expanded, setExpanded] = useState<Set<number>>(new Set())
  const [approvalState, setApprovalState] = useState<ApprovalState>({})
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const data = await fetchPendingApprovals()
      setItems(data)
      const initial: ApprovalState = {}
      data.forEach((item) => {
        initial[item.log.id] = { action: null, notes: '', submitting: false, done: false }
      })
      setApprovalState(initial)
    } catch {}
    setLoading(false)
  }, [])

  useEffect(() => { load() }, [load])

  const toggleExpanded = (id: number) => {
    setExpanded((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const setAction = (logId: number, action: ApprovalAction) => {
    setApprovalState((prev) => ({
      ...prev,
      [logId]: { ...prev[logId], action },
    }))
  }

  const setNotes = (logId: number, notes: string) => {
    setApprovalState((prev) => ({
      ...prev,
      [logId]: { ...prev[logId], notes },
    }))
  }

  const submit = async (logId: number) => {
    const state = approvalState[logId]
    if (!state?.action || !user) return

    setApprovalState((prev) => ({
      ...prev,
      [logId]: { ...prev[logId], submitting: true },
    }))

    try {
      await submitApproval(logId, {
        supervisor_id: user.id,
        supervisor_name: user.name,
        action: state.action,
        notes: state.notes || undefined,
      })
      setApprovalState((prev) => ({
        ...prev,
        [logId]: { ...prev[logId], submitting: false, done: true },
      }))
      // Remove from list after short delay
      setTimeout(() => {
        setItems((prev) => prev.filter((item) => item.log.id !== logId))
      }, 2000)
    } catch {
      setApprovalState((prev) => ({
        ...prev,
        [logId]: { ...prev[logId], submitting: false },
      }))
    }
  }

  return (
    <div className="app-shell">
      <header className="page-header gap-4 px-6">
        <button onClick={() => navigate('/supervisor')} className="text-slate-200 hover:text-white">
          <ChevronLeft size={24} />
        </button>
        <div>
          <p className="text-xs text-slate-200">Back-Office</p>
          <h1 className="text-xl font-bold">Escalation Queue</h1>
        </div>
      </header>

      <div className="content-reveal max-w-3xl mx-auto px-4 py-6 pb-24 space-y-4">
        {loading && (
          <div className="space-y-3">
            <SkeletonCard />
            <SkeletonCard />
            <SkeletonCard />
          </div>
        )}

        {!loading && items.length === 0 && (
          <div className="bg-white rounded-xl border p-12 text-center shadow-sm">
            <CheckCircle size={48} className="mx-auto text-green-300 mb-3" />
            <h2 className="text-lg font-semibold text-gray-700">All Clear!</h2>
            <p className="text-gray-400 text-sm mt-1">No pending escalations</p>
          </div>
        )}

        {items.map((item) => {
          const logId = item.log.id
          const state = approvalState[logId] ?? { action: null, notes: '', submitting: false, done: false }
          const isExpanded = expanded.has(logId)
          const triage = item.triage ?? null
          const escalation = item.escalation ?? null
          const evidence = item.evidence ?? null

          // Try to get evidence from decision logs
          const ticket = item.ticket

          return (
            <div
              key={logId}
              className={`bg-white rounded-xl border shadow-sm overflow-hidden transition-all ${
                state.done ? 'border-green-300 opacity-60' : 'border-gray-200'
              }`}
            >
              {/* Card header */}
              <button
                onClick={() => toggleExpanded(logId)}
                aria-expanded={isExpanded}
                aria-controls={`escalation-details-${logId}`}
                aria-label={`${isExpanded ? 'Collapse' : 'Expand'} escalation for ticket ${ticket?.ticket_id ?? logId}`}
                className="w-full flex items-start justify-between gap-4 p-4 hover:bg-gray-50 transition text-left"
              >
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-xs font-mono text-gray-400">{ticket?.ticket_id}</span>
                    {triage?.risk_level && <RiskBadge level={triage.risk_level} size="sm" />}
                  </div>
                  <p className="text-sm font-medium text-gray-800 line-clamp-2">
                    {ticket?.issue_text ?? '—'}
                  </p>
                  {ticket?.location_context && (
                    <p className="text-xs text-gray-400 mt-1">📍 {ticket.location_context}</p>
                  )}
                  {triage?.confidence != null && (
                    <div className="mt-2">
                      <ConfidenceMeter confidence={triage.confidence} showLabel={false} />
                    </div>
                  )}
                </div>
                <div className="flex-shrink-0" aria-hidden="true">
                  {isExpanded ? <ChevronUp size={18} className="text-gray-400" /> : <ChevronDown size={18} className="text-gray-400" />}
                </div>
              </button>

              {/* Expanded details */}
              {isExpanded && (
                <div id={`escalation-details-${logId}`} className="border-t px-4 pb-4 pt-4 space-y-4">
                  {/* Reason codes */}
                  <div>
                    <p className="text-xs text-gray-500 mb-2">Escalation Reasons</p>
                    <div className="flex flex-wrap gap-1">
                      {triage?.confidence != null && (
                        <span className="bg-amber-100 text-amber-800 text-xs px-2 py-0.5 rounded-full">
                          Confidence: {Math.round(triage.confidence * 100)}%
                        </span>
                      )}
                      {(escalation?.reason_codes ?? []).map((code) => (
                        <span key={code} className="bg-red-100 text-red-800 text-xs px-2 py-0.5 rounded-full font-mono">
                          {code}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Triage detail */}
                  {triage && (
                    <>
                      {triage.suspected_root_causes && triage.suspected_root_causes.length > 0 && (
                        <div>
                          <p className="text-xs text-gray-500 mb-2">Suspected Root Causes</p>
                          <ol className="space-y-1">
                            {triage.suspected_root_causes.map((c, i) => (
                              <li key={i} className="text-sm text-gray-700 flex gap-2">
                                <span className="text-blue-500 font-bold">{i + 1}.</span> {c}
                              </li>
                            ))}
                          </ol>
                        </div>
                      )}

                      {triage.recommended_next_steps && triage.recommended_next_steps.length > 0 && (
                        <div>
                          <p className="text-xs text-gray-500 mb-2">AI Recommended Next Steps</p>
                          <ul className="space-y-1">
                            {triage.recommended_next_steps.map((step, i) => (
                              <li key={i} className="text-sm text-gray-700">• {step}</li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {triage.safety_notes && triage.safety_notes.length > 0 && (
                        <div className="bg-amber-50 rounded-lg p-3">
                          <p className="text-xs font-semibold text-amber-800 mb-1">⚠ Safety Notes</p>
                          {triage.safety_notes.map((note, i) => (
                            <p key={i} className="text-xs text-amber-700">• {note}</p>
                          ))}
                        </div>
                      )}
                    </>
                  )}

                  {/* Evidence agent output */}
                  {evidence && evidence.missing_evidence.length > 0 && (
                    <div>
                      <p className="text-xs text-gray-500 mb-2">Evidence Still Needed</p>
                      <div className="flex flex-wrap gap-1">
                        {evidence.missing_evidence.map((name) => (
                          <span key={name} className="bg-blue-100 text-blue-700 text-xs px-2 py-0.5 rounded-full">
                            {name}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Evidence collected */}
                  {ticket?.evidence_json && ticket.evidence_json !== '{}' && (
                    <div>
                      <p className="text-xs text-gray-500 mb-2">Evidence Collected</p>
                      <div className="bg-gray-50 rounded-lg p-3 font-mono text-xs text-gray-700 overflow-auto max-h-32">
                        {(() => {
                          try {
                            return JSON.stringify(JSON.parse(ticket.evidence_json), null, 2)
                          } catch {
                            return ticket.evidence_json
                          }
                        })()}
                      </div>
                    </div>
                  )}

                  {/* Decision log timestamp */}
                  <p className="text-xs text-gray-400">
                    Agent: {item.log.agent_name} v{item.log.agent_version ?? '1'} •{' '}
                    {new Date(item.log.timestamp).toLocaleString()}
                  </p>

                  {/* Approval controls */}
                  {state.done ? (
                    <div className="flex items-center gap-2 py-2">
                      <CheckCircle size={18} className="text-green-500" />
                      <span className="text-sm font-semibold text-green-700">
                        Decision submitted: {state.action?.toUpperCase()}
                      </span>
                    </div>
                  ) : (
                    <div className="space-y-3 pt-2 border-t">
                      <p className="text-xs font-semibold text-gray-700">Your Decision</p>
                      <div className="grid grid-cols-3 gap-2">
                        <button
                          onClick={() => setAction(logId, 'approved')}
                          className={`flex items-center justify-center gap-1 rounded-lg border-2 py-2 text-xs font-semibold transition ${
                            state.action === 'approved'
                              ? 'border-green-500 bg-green-50 text-green-700'
                              : 'border-gray-200 text-gray-500 hover:border-green-300'
                          }`}
                        >
                          <CheckCircle size={14} /> Approve
                        </button>
                        <button
                          onClick={() => setAction(logId, 'denied')}
                          className={`flex items-center justify-center gap-1 rounded-lg border-2 py-2 text-xs font-semibold transition ${
                            state.action === 'denied'
                              ? 'border-red-500 bg-red-50 text-red-700'
                              : 'border-gray-200 text-gray-500 hover:border-red-300'
                          }`}
                        >
                          <XCircle size={14} /> Deny
                        </button>
                        <button
                          onClick={() => setAction(logId, 'info_requested')}
                          className={`flex items-center justify-center gap-1 rounded-lg border-2 py-2 text-xs font-semibold transition ${
                            state.action === 'info_requested'
                              ? 'border-blue-500 bg-blue-50 text-blue-700'
                              : 'border-gray-200 text-gray-500 hover:border-blue-300'
                          }`}
                        >
                          <HelpCircle size={14} /> More Info
                        </button>
                      </div>

                      <textarea
                        className="input-field resize-none text-sm w-full"
                        rows={2}
                        placeholder="Notes for the field technician (optional)…"
                        value={state.notes}
                        onChange={(e) => setNotes(logId, e.target.value)}
                      />

                      <button
                        onClick={() => submit(logId)}
                        disabled={!state.action || state.submitting}
                        className="btn-primary w-full"
                      >
                        {state.submitting ? 'Submitting…' : 'Submit Decision'}
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          )
        })}
      </div>
      <SupervisorTabBar />
    </div>
  )
}
