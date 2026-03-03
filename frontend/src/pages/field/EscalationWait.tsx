import { useEffect, useState } from 'react'
import { useParams, useLocation, useNavigate } from 'react-router-dom'
import { ChevronLeft, Clock, CheckCircle, XCircle, HelpCircle } from 'lucide-react'
import { useWebSocket } from '../../hooks/useWebSocket'
import { fetchTicketDetail } from '../../services/api'
import { ConfidenceMeter } from '../../components/ConfidenceMeter'
import { RiskBadge } from '../../components/RiskBadge'
import type { WsMessage, WsApprovalMsg, WorkflowResult } from '../../types'

export default function EscalationWait() {
  const { ticketId } = useParams<{ ticketId: string }>()
  const location = useLocation()
  const navigate = useNavigate()
  const result = location.state?.result as WorkflowResult | undefined

  const [approvalMsg, setApprovalMsg] = useState<WsApprovalMsg | null>(null)
  const [elapsed, setElapsed] = useState(0)

  useEffect(() => {
    const timer = setInterval(() => setElapsed((s) => s + 1), 1000)
    return () => clearInterval(timer)
  }, [])

  useWebSocket('tech', (msg: WsMessage) => {
    if (msg.type === 'APPROVAL_UPDATE') {
      const approval = msg as WsApprovalMsg
      if (approval.ticket_id === ticketId) {
        setApprovalMsg(approval)
      }
    }
  })

  const formatElapsed = (s: number) => {
    const m = Math.floor(s / 60)
    const sec = s % 60
    return m > 0 ? `${m}m ${sec}s` : `${sec}s`
  }

  const triage = result?.triage

  return (
    <div className="app-shell">
      <header className="page-header">
        <button onClick={() => navigate('/field')} className="text-slate-200 hover:text-white">
          <ChevronLeft size={24} />
        </button>
        <div className="text-center">
          <p className="text-xs text-slate-200">Escalation</p>
          <h1 className="text-sm font-bold font-mono">{ticketId}</h1>
        </div>
        <div className="w-6" />
      </header>

      <main className="content-reveal max-w-lg mx-auto px-4 py-6 space-y-5">
        {!approvalMsg ? (
          /* Waiting state */
          <>
            <div className="card text-center py-8">
              <div className="relative inline-flex">
                <div className="w-16 h-16 rounded-full border-4 border-amber-200 flex items-center justify-center mb-4">
                  <Clock size={28} className="text-amber-500 animate-pulse" />
                </div>
              </div>
              <h2 className="text-lg font-bold text-gray-800 mt-2">
                Awaiting Supervisor Approval
              </h2>
              <p className="text-sm text-gray-500 mt-1">
                Your supervisor has been notified. Stay on site.
              </p>
              <p className="text-xs text-gray-400 mt-3">
                Waiting: <span className="font-mono font-bold">{formatElapsed(elapsed)}</span>
              </p>
            </div>

            {triage && result?.escalation && (
              <>
                <div className="card">
                  <h3 className="text-xs text-gray-500 uppercase tracking-wide mb-3">
                    Why Escalated
                  </h3>
                  <div className="space-y-2 mb-3">
                    {(result.escalation.reason_codes ?? []).map((code) => (
                      <div key={code} className="flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-red-500" />
                        <span className="text-sm text-gray-700">
                          {code === 'LOW_CONFIDENCE' && `AI confidence is ${Math.round(triage.confidence * 100)}% (below 80% threshold)`}
                          {code === 'CONFIDENCE_FLOOR_BREACH' && `AI confidence is critically low (below 30% floor) — mandatory human review`}
                          {code === 'HIGH_RISK' && 'Risk level classified as HIGH'}
                          {code === 'SAFETY_ACTION' && 'Recommended steps include safety-critical actions'}
                          {code === 'LLM_UNAVAILABLE' && 'AI service unavailable — all tickets are escalated until service is restored'}
                          {!['LOW_CONFIDENCE', 'CONFIDENCE_FLOOR_BREACH', 'HIGH_RISK', 'SAFETY_ACTION', 'LLM_UNAVAILABLE'].includes(code) && code}
                        </span>
                      </div>
                    ))}
                  </div>
                  <ConfidenceMeter confidence={triage.confidence} />
                </div>

                <div className="card">
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="text-xs text-gray-500 uppercase tracking-wide">AI Assessment</h3>
                    <RiskBadge level={triage.risk_level} size="sm" />
                  </div>
                  <ul className="space-y-1">
                    {triage.suspected_root_causes.slice(0, 2).map((c, i) => (
                      <li key={i} className="text-sm text-gray-700">• {c}</li>
                    ))}
                  </ul>
                </div>
              </>
            )}

            <div className="rounded-xl bg-blue-50 border border-blue-200 p-3 text-xs text-blue-700">
              <strong>While you wait:</strong> Keep the area safe. Do not restart the engine or
              perform any repairs until supervisor approval is received. Document any changes in
              engine condition.
            </div>
          </>
        ) : (
          /* Decision received */
          <div className="space-y-5">
            <div className={`card text-center py-8 ${
              approvalMsg.action === 'approved'
                ? 'border-green-300 bg-green-50'
                : approvalMsg.action === 'denied'
                ? 'border-red-300 bg-red-50'
                : 'border-blue-300 bg-blue-50'
            }`}>
              {approvalMsg.action === 'approved' && (
                <CheckCircle size={48} className="mx-auto text-green-600 mb-3" />
              )}
              {approvalMsg.action === 'denied' && (
                <XCircle size={48} className="mx-auto text-red-600 mb-3" />
              )}
              {approvalMsg.action === 'info_requested' && (
                <HelpCircle size={48} className="mx-auto text-blue-600 mb-3" />
              )}

              <h2 className="text-xl font-bold text-gray-800">
                {approvalMsg.action === 'approved' && 'Approved — Proceed'}
                {approvalMsg.action === 'denied' && 'Denied — Hold'}
                {approvalMsg.action === 'info_requested' && 'More Info Needed'}
              </h2>
              <p className="text-sm text-gray-600 mt-1">
                Reviewed by <strong>{approvalMsg.supervisor}</strong>
              </p>
            </div>

            {approvalMsg.notes && (
              <div className="card">
                <h3 className="text-xs text-gray-500 uppercase tracking-wide mb-2">
                  Supervisor Notes
                </h3>
                <p className="text-sm text-gray-700">{approvalMsg.notes}</p>
              </div>
            )}

            <button
              onClick={() => navigate(`/field/ticket/${ticketId}`)}
              className="btn-primary w-full"
            >
              View Full Ticket
            </button>
            <button
              onClick={() => navigate('/field')}
              className="btn-secondary w-full"
            >
              Back to Dashboard
            </button>
          </div>
        )}
      </main>
    </div>
  )
}
