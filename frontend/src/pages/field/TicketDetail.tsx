import { useCallback, useEffect, useState } from 'react'
import { useParams, useLocation, useNavigate } from 'react-router-dom'
import { ChevronLeft, AlertTriangle, CheckSquare, Square, ShieldAlert, Clock, RefreshCw, FileSearch } from 'lucide-react'
import { fetchTicketDetail, fetchTicketWorkflowTimeline, fetchWorkflowLatest, patchTicket } from '../../services/api'
import { useWebSocket } from '../../hooks/useWebSocket'
import { ConfidenceMeter } from '../../components/ConfidenceMeter'
import { RiskBadge } from '../../components/RiskBadge'
import { StatusBadge } from '../../components/StatusBadge'
import { SkeletonCard } from '../../components/Skeleton'
import type {
  ServiceTicket,
  TicketStatus,
  WorkflowEventView,
  WorkflowLatestView,
  WorkflowResult,
  WsMessage,
  WsWorkflowEventMsg,
} from '../../types'

export default function TicketDetail() {
  const { ticketId } = useParams<{ ticketId: string }>()
  const location = useLocation()
  const navigate = useNavigate()

  const [ticket, setTicket] = useState<ServiceTicket | null>(null)
  const [latest, setLatest] = useState<WorkflowLatestView | null>(null)
  const [timelineWorkflowId, setTimelineWorkflowId] = useState<string | null>(null)
  const [timelineEvents, setTimelineEvents] = useState<WorkflowEventView[]>([])
  const [loading, setLoading] = useState(true)
  const [fetchError, setFetchError] = useState<string | null>(null)
  const [fetchErrorKind, setFetchErrorKind] = useState<'not_found' | 'network' | null>(null)
  const [completedSteps, setCompletedSteps] = useState<Set<number>>(new Set())
  const [startingWork, setStartingWork] = useState(false)
  const [resolving, setResolving] = useState(false)

  const passedResult = location.state?.result as WorkflowResult | undefined

  const load = useCallback(async () => {
    if (!ticketId) return
    setFetchError(null)
    setFetchErrorKind(null)

    try {
      // Primary: fetch the ticket itself (always works if ticket exists)
      let ticketData: { ticket: ServiceTicket } | null = null
      try {
        ticketData = await fetchTicketDetail(ticketId)
      } catch (err: unknown) {
        const status = (err as { response?: { status?: number } })?.response?.status
        if (status === 404) {
          setFetchError('This ticket does not exist.')
          setFetchErrorKind('not_found')
        } else {
          setFetchError('Could not reach the server. Check your connection.')
          setFetchErrorKind('network')
        }
        return
      }

      setTicket(ticketData.ticket)

      // Enrichment: try workflow latest (non-fatal if 404 — ticket may not have been analyzed yet)
      try {
        const latestData = await fetchWorkflowLatest(ticketId)
        setLatest(latestData)
        // Use the richer ticket data from workflow/latest if available
        if (latestData.ticket) setTicket(latestData.ticket)
      } catch {
        // 404 or server error — just skip, the ticket still renders
      }

      // Enrichment: try workflow timeline (non-fatal)
      try {
        const timelineData = await fetchTicketWorkflowTimeline(ticketId)
        setTimelineWorkflowId(timelineData.workflow_id)
        setTimelineEvents(timelineData.events)
      } catch {
        // skip
      }
    } finally {
      setLoading(false)
    }
  }, [ticketId])

  useEffect(() => { void load() }, [load])

  useWebSocket('tech', (msg: WsMessage) => {
    if (!ticketId) return
    if (msg.type !== 'WORKFLOW_EVENT') return
    const wfMsg = msg as WsWorkflowEventMsg
    if (wfMsg.event.ticket_id !== ticketId) return
    setTimelineWorkflowId((prev) => prev ?? wfMsg.event.workflow_id)
    setTimelineEvents((prev) => {
      if (prev.some((event) => event.event_id === wfMsg.event.event_id)) return prev
      return [...prev, wfMsg.event].sort((a, b) => a.event_id - b.event_id)
    })
  })

  const toggleStep = (idx: number) => {
    setCompletedSteps((prev) => {
      const next = new Set(prev)
      if (next.has(idx)) next.delete(idx)
      else next.add(idx)
      return next
    })
  }

  const approvals = latest?.approvals ?? []
  const workflowResult: WorkflowResult | null = passedResult ?? (
    latest
      ? {
          knowledge: latest.outputs.knowledge ?? null,
          evidence: latest.outputs.evidence ?? null,
          triage: latest.outputs.triage ?? null,
          escalation: latest.outputs.escalation ?? {
            escalation_required: false,
            reason_codes: [],
            required_role: 'none',
            approval_required_for_actions: [],
          },
          status: ticket?.status ?? '',
          next_action: '',
        }
      : null
  )

  const canStartWork = ticket?.status === 'APPROVED'
  const canMarkResolved = ticket?.status === 'IN_PROGRESS'
  const latestTimelineEvent = timelineEvents.length ? timelineEvents[timelineEvents.length - 1] : null
  const timelineSourceMode =
    timelineEvents.some((event) => event.event_type === 'FALLBACK_ENGAGED') ||
    latestTimelineEvent?.payload?.source_mode === 'fallback'
      ? 'fallback'
      : 'llm'

  const handleStartWork = async () => {
    if (!ticketId || !canStartWork || startingWork) return
    setStartingWork(true)
    try {
      await patchTicket(ticketId, { status: 'IN_PROGRESS' as TicketStatus })
      await load()
    } finally {
      setStartingWork(false)
    }
  }

  const handleMarkResolved = async () => {
    if (!ticketId || !canMarkResolved || resolving) return
    setResolving(true)
    try {
      await patchTicket(ticketId, { status: 'RESOLVED' as TicketStatus })
      await load()
    } finally {
      setResolving(false)
    }
  }

  if (loading && !passedResult) {
    return (
      <div className="app-shell">
        <header className="page-header">
          <button onClick={() => navigate('/field')} className="text-slate-200 hover:text-white">
            <ChevronLeft size={24} />
          </button>
          <h1 className="text-lg font-bold">Ticket Detail</h1>
          <div className="w-6" />
        </header>
        <div className="max-w-lg mx-auto px-4 py-5 space-y-3">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
      </div>
    )
  }

  if (fetchError && !passedResult) {
    const isNotFound = fetchErrorKind === 'not_found'
    return (
      <div className="app-shell">
        <header className="page-header">
          <button onClick={() => navigate('/field')} className="text-slate-200 hover:text-white">
            <ChevronLeft size={24} />
          </button>
          <h1 className="text-lg font-bold">Ticket Detail</h1>
          <div className="w-6" />
        </header>
        <div className="content-reveal max-w-lg mx-auto px-4 py-8">
          <div className={`card text-center py-8 ${isNotFound ? 'border-slate-200 bg-slate-50' : 'border-red-200 bg-red-50'}`}>
            {isNotFound ? (
              <FileSearch size={32} className="mx-auto text-slate-400 mb-3" />
            ) : (
              <AlertTriangle size={32} className="mx-auto text-red-400 mb-3" />
            )}
            <p className={`text-sm font-medium mb-1 ${isNotFound ? 'text-slate-700' : 'text-red-700'}`}>
              {isNotFound ? 'Ticket not found' : 'Connection error'}
            </p>
            <p className={`text-xs ${isNotFound ? 'text-slate-500' : 'text-red-500'}`}>
              {fetchError}
            </p>
            {isNotFound ? (
              <button
                onClick={() => navigate('/field')}
                className="btn-secondary mt-4 inline-flex items-center gap-2"
              >
                <ChevronLeft size={14} /> Back to Dashboard
              </button>
            ) : (
              <button
                onClick={() => { setLoading(true); void load() }}
                className="btn-secondary mt-4 inline-flex items-center gap-2"
              >
                <RefreshCw size={14} /> Retry
              </button>
            )}
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="app-shell">
      <header className="page-header">
        <button onClick={() => navigate('/field')} className="text-slate-200 hover:text-white">
          <ChevronLeft size={24} />
        </button>
        <div className="text-center">
          <p className="text-xs text-slate-200">Ticket Detail</p>
          <h1 className="text-sm font-bold font-mono">{ticketId}</h1>
        </div>
        <div className="w-6" />
      </header>

      <main className="content-reveal max-w-lg mx-auto px-4 py-5 space-y-4">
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

        {latestTimelineEvent && (
          <div className="card">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs text-gray-500 uppercase tracking-wide">Live Workflow</p>
                <p className="text-sm font-semibold text-gray-800 mt-1">
                  {latestTimelineEvent.event_type.replace(/_/g, ' ')}
                </p>
                <p className="text-xs text-gray-500 mt-1">
                  Stage: {latestTimelineEvent.stage}
                  {timelineWorkflowId ? ` • ${timelineWorkflowId}` : ''}
                </p>
                <p className="text-xs text-gray-500 mt-1">
                  Updated {new Date(latestTimelineEvent.timestamp).toLocaleString()}
                </p>
              </div>
              <span
                className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                  timelineSourceMode === 'fallback'
                    ? 'bg-slate-100 text-slate-700 border border-slate-200'
                    : 'bg-emerald-100 text-emerald-700 border border-emerald-200'
                }`}
              >
                {timelineSourceMode === 'fallback' ? 'Fallback' : 'LLM'}
              </span>
            </div>
          </div>
        )}

        {/* Issue */}
        <div className="card">
          <h2 className="text-xs text-gray-500 uppercase tracking-wide mb-2">Issue Reported</h2>
          <p className="text-sm text-gray-800 leading-relaxed">
            {ticket?.issue_text ?? workflowResult?.triage?.suspected_root_causes?.[0] ?? '—'}
          </p>
          {ticket?.location_context && (
            <p className="text-xs text-gray-400 mt-2">📍 {ticket.location_context}</p>
          )}
        </div>

        {canStartWork && (
          <button
            onClick={handleStartWork}
            disabled={startingWork}
            className="btn-primary w-full"
          >
            {startingWork ? 'Starting Work…' : 'Start Repair Work'}
          </button>
        )}

        {ticket?.status === 'APPROVED' && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800">
            Supervisor approved this ticket. Move it to <strong>In Progress</strong> before completing the fix.
          </div>
        )}

        {canMarkResolved && (
          <button
            onClick={handleMarkResolved}
            disabled={resolving}
            className="btn-success w-full"
          >
            {resolving ? 'Marking Resolved…' : 'Mark Resolved'}
          </button>
        )}

        {/* No workflow results yet — show informational message */}
        {!workflowResult && !passedResult && ticket && (
          <div className="card border-blue-100 bg-blue-50 text-center py-6">
            <Clock size={28} className="mx-auto text-blue-400 mb-2" />
            <p className="text-sm font-medium text-blue-800">No AI analysis available yet</p>
            <p className="text-xs text-blue-600 mt-1">
              The workflow has not been run for this ticket, or results are still processing.
            </p>
          </div>
        )}

        {/* Triage results */}
        {workflowResult?.triage && (
          <>
            {/* Risk + Confidence */}
            <div className="card space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-gray-700">AI Triage Result</h2>
                <RiskBadge level={workflowResult.triage.risk_level} size="sm" />
              </div>
              <ConfidenceMeter confidence={workflowResult.triage.confidence} />
            </div>

            {/* Root causes */}
            <div className="card">
              <h2 className="text-xs text-gray-500 uppercase tracking-wide mb-3">
                Suspected Root Causes
              </h2>
              <ol className="space-y-2">
                {workflowResult.triage.suspected_root_causes.map((cause, i) => (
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
                {workflowResult.triage.recommended_next_steps.map((step, i) => (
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
            {workflowResult.triage.safety_notes.length > 0 && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 space-y-2">
                <h2 className="text-sm font-semibold text-amber-800 flex items-center gap-2">
                  <AlertTriangle size={16} /> Safety Notes
                </h2>
                <ul className="space-y-1">
                  {workflowResult.triage.safety_notes.map((note, i) => (
                    <li key={i} className="text-xs text-amber-800">• {note}</li>
                  ))}
                </ul>
              </div>
            )}

            {/* Evidence suggestions */}
            {workflowResult.evidence && workflowResult.evidence.missing_evidence.length > 0 && (
              <div className="card">
                <h2 className="text-xs text-gray-500 uppercase tracking-wide mb-3">
                  Evidence Still Needed
                </h2>
                <div className="flex flex-wrap gap-2">
                  {workflowResult.evidence.missing_evidence.map((e, i) => (
                    <span key={i} className="bg-blue-50 text-blue-700 text-xs px-2 py-1 rounded-full border border-blue-200">
                      {e.replace(/_/g, ' ')}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Escalation required notice */}
            {workflowResult.escalation?.escalation_required && (
              <div className="rounded-xl border border-red-200 bg-red-50 p-4">
                <div className="flex items-center gap-2 mb-2">
                  <ShieldAlert size={18} className="text-red-600" />
                  <h2 className="text-sm font-bold text-red-800">Supervisor Approval Required</h2>
                </div>
                <div className="flex flex-wrap gap-1 mb-2">
                  {workflowResult.escalation.reason_codes.map((code) => (
                    <span key={code} className="bg-red-100 text-red-800 text-xs px-2 py-0.5 rounded-full font-mono">
                      {code}
                    </span>
                  ))}
                </div>
                <button
                  onClick={() =>
                    navigate(`/field/ticket/${ticketId}/wait`, { state: { result: workflowResult } })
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
