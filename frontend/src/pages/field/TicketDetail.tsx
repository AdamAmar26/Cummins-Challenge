import { useCallback, useEffect, useState } from 'react'
import { useParams, useLocation, useNavigate } from 'react-router-dom'
import {
  ChevronLeft, AlertTriangle, CheckSquare, Square, ShieldAlert, Clock, RefreshCw, FileSearch,
} from 'lucide-react'
import { fetchTicketDetail, fetchTicketWorkflowTimeline, fetchWorkflowLatest, patchTicket } from '../../services/dataService'
import { useWebSocket } from '../../hooks/useWebSocket'
import { ConfidenceMeter } from '../../components/ConfidenceMeter'
import { RiskBadge } from '../../components/RiskBadge'
import { StatusBadge } from '../../components/StatusBadge'
import { SkeletonCard } from '../../components/Skeleton'
import type { ServiceTicket, TicketStatus, WorkflowEventView, WorkflowLatestView, WorkflowResult, WsMessage, WsWorkflowEventMsg } from '../../types'
import { AppShell } from '@/components/layout/AppShell'
import { PageContainer } from '@/components/layout/PageContainer'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { cn } from '@/lib/utils'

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
    setFetchError(null); setFetchErrorKind(null)
    try {
      let ticketData: { ticket: ServiceTicket } | null = null
      try {
        ticketData = await fetchTicketDetail(ticketId)
      } catch (err: unknown) {
        const status = (err as { response?: { status?: number } })?.response?.status
        if (status === 404) { setFetchError('This ticket does not exist.'); setFetchErrorKind('not_found') }
        else { setFetchError('Could not reach the server. Check your connection.'); setFetchErrorKind('network') }
        return
      }
      setTicket(ticketData.ticket)
      try {
        const latestData = await fetchWorkflowLatest(ticketId)
        setLatest(latestData)
        if (latestData.ticket) setTicket(latestData.ticket)
      } catch { /* non-fatal */ }
      try {
        const timelineData = await fetchTicketWorkflowTimeline(ticketId)
        setTimelineWorkflowId(timelineData.workflow_id)
        setTimelineEvents(timelineData.events)
      } catch { /* non-fatal */ }
    } finally { setLoading(false) }
  }, [ticketId])

  useEffect(() => { void load() }, [load])

  useWebSocket('tech', (msg: WsMessage) => {
    if (!ticketId || msg.type !== 'WORKFLOW_EVENT') return
    const wfMsg = msg as WsWorkflowEventMsg
    if (wfMsg.event.ticket_id !== ticketId) return
    setTimelineWorkflowId(prev => prev ?? wfMsg.event.workflow_id)
    setTimelineEvents(prev => {
      if (prev.some(e => e.event_id === wfMsg.event.event_id)) return prev
      return [...prev, wfMsg.event].sort((a, b) => a.event_id - b.event_id)
    })
  })

  const toggleStep = (idx: number) => {
    setCompletedSteps(prev => { const next = new Set(prev); if (next.has(idx)) next.delete(idx); else next.add(idx); return next })
  }

  const approvals = latest?.approvals ?? []
  const workflowResult: WorkflowResult | null = passedResult ?? (
    latest ? {
      knowledge: latest.outputs.knowledge ?? null, evidence: latest.outputs.evidence ?? null,
      triage: latest.outputs.triage ?? null, escalation: latest.outputs.escalation ?? { escalation_required: false, reason_codes: [], required_role: 'none', approval_required_for_actions: [] },
      status: ticket?.status ?? '', next_action: '',
    } : null
  )

  const canStartWork = ticket?.status === 'APPROVED'
  const canMarkResolved = ticket?.status === 'IN_PROGRESS'
  const latestTimelineEvent = timelineEvents.length ? timelineEvents[timelineEvents.length - 1] : null
  const timelineSourceMode = timelineEvents.some(e => e.event_type === 'FALLBACK_ENGAGED') || latestTimelineEvent?.payload?.source_mode === 'fallback' ? 'fallback' : 'llm'

  const handleStartWork = async () => {
    if (!ticketId || !canStartWork || startingWork) return
    setStartingWork(true)
    try { await patchTicket(ticketId, { status: 'IN_PROGRESS' as TicketStatus }); await load() }
    finally { setStartingWork(false) }
  }

  const handleMarkResolved = async () => {
    if (!ticketId || !canMarkResolved || resolving) return
    setResolving(true)
    try { await patchTicket(ticketId, { status: 'RESOLVED' as TicketStatus }); await load() }
    finally { setResolving(false) }
  }

  const BackHeader = () => (
    <header className="sticky top-0 z-50 border-b border-border bg-background/95 backdrop-blur">
      <div className="flex h-14 items-center gap-3 px-4">
        <Button variant="ghost" size="icon" onClick={() => navigate('/field')} aria-label="Back to dashboard" className="h-9 w-9">
          <ChevronLeft className="h-5 w-5" aria-hidden="true" />
        </Button>
        <div className="flex-1 min-w-0">
          <p className="text-xs text-muted-foreground">Ticket Detail</p>
          <p className="text-sm font-bold font-mono truncate">{ticketId}</p>
        </div>
        <Button variant="ghost" size="icon" onClick={() => { setLoading(true); void load() }} aria-label="Refresh ticket" className="h-8 w-8">
          <RefreshCw className={cn('h-3.5 w-3.5', loading && 'animate-spin')} aria-hidden="true" />
        </Button>
      </div>
    </header>
  )

  if (loading && !passedResult) {
    return (
      <AppShell>
        <BackHeader />
        <PageContainer className="space-y-3">
          <SkeletonCard /><SkeletonCard /><SkeletonCard />
        </PageContainer>
      </AppShell>
    )
  }

  if (fetchError && !passedResult) {
    const isNotFound = fetchErrorKind === 'not_found'
    return (
      <AppShell>
        <BackHeader />
        <PageContainer>
          <Card className={cn('text-center py-10', isNotFound ? '' : 'border-destructive/40')}>
            <CardContent className="pt-0 space-y-3">
              {isNotFound
                ? <FileSearch className="h-10 w-10 mx-auto text-muted-foreground/50" aria-hidden="true" />
                : <AlertTriangle className="h-10 w-10 mx-auto text-destructive/60" aria-hidden="true" />}
              <p className="font-medium">{isNotFound ? 'Ticket not found' : 'Connection error'}</p>
              <p className="text-sm text-muted-foreground">{fetchError}</p>
              {isNotFound
                ? <Button variant="outline" onClick={() => navigate('/field')} className="gap-1.5"><ChevronLeft className="h-4 w-4" />Dashboard</Button>
                : <Button variant="outline" onClick={() => { setLoading(true); void load() }} className="gap-1.5"><RefreshCw className="h-4 w-4" />Retry</Button>}
            </CardContent>
          </Card>
        </PageContainer>
      </AppShell>
    )
  }

  return (
    <AppShell>
      <BackHeader />

      <PageContainer as="main" className="space-y-4 animate-content-reveal max-w-2xl">
        {/* Status + priority header */}
        {ticket && (
          <Card>
            <CardContent className="pt-4 flex items-start justify-between gap-3">
              <div>
                <p className="text-xs text-muted-foreground mb-1">Status</p>
                <StatusBadge status={ticket.status} />
              </div>
              <div className="text-right">
                <p className="text-xs text-muted-foreground mb-1">Priority</p>
                <span className={cn('text-sm font-bold capitalize', ticket.priority === 'high' ? 'text-destructive' : ticket.priority === 'medium' ? 'text-amber-600' : 'text-emerald-600')}>
                  {ticket.priority}
                </span>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Live workflow event */}
        {latestTimelineEvent && (
          <Card>
            <CardContent className="pt-4 flex items-start justify-between gap-3">
              <div>
                <p className="text-xs text-muted-foreground uppercase tracking-wide">Live Workflow</p>
                <p className="text-sm font-semibold mt-1">{latestTimelineEvent.event_type.replace(/_/g, ' ')}</p>
                <p className="text-xs text-muted-foreground mt-0.5">Stage: {latestTimelineEvent.stage}</p>
                <p className="text-xs text-muted-foreground">{new Date(latestTimelineEvent.timestamp).toLocaleString()}</p>
              </div>
              <Badge variant="outline" className={cn('flex-shrink-0', timelineSourceMode === 'fallback' ? 'border-border' : 'border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-700 dark:bg-emerald-950 dark:text-emerald-300')}>
                {timelineSourceMode === 'fallback' ? 'Fallback' : 'LLM'}
              </Badge>
            </CardContent>
          </Card>
        )}

        {/* Issue description */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Issue Reported</CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            <p className="text-sm leading-relaxed">{ticket?.issue_text ?? workflowResult?.triage?.suspected_root_causes?.[0] ?? '—'}</p>
            {ticket?.location_context && (
              <p className="text-xs text-muted-foreground mt-2">📍 {ticket.location_context}</p>
            )}
          </CardContent>
        </Card>

        {/* Actions */}
        {canStartWork && (
          <>
            <Alert className="border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-700 dark:bg-emerald-950 dark:text-emerald-200">
              <AlertDescription className="text-sm">Supervisor approved this ticket. Click below to begin repair work.</AlertDescription>
            </Alert>
            <Button onClick={handleStartWork} disabled={startingWork} className="w-full gap-2">
              {startingWork ? 'Starting Work…' : 'Start Repair Work'}
            </Button>
          </>
        )}

        {canMarkResolved && (
          <Button onClick={handleMarkResolved} disabled={resolving} className="w-full gap-2 bg-emerald-600 hover:bg-emerald-700 text-white">
            {resolving ? 'Marking Resolved…' : 'Mark Resolved'}
          </Button>
        )}

        {/* No AI analysis yet */}
        {!workflowResult && !passedResult && ticket && (
          <Card>
            <CardContent className="pt-6 text-center space-y-2">
              <Clock className="h-8 w-8 mx-auto text-muted-foreground/40" aria-hidden="true" />
              <p className="text-sm font-medium">No AI analysis available yet</p>
              <p className="text-xs text-muted-foreground">The workflow has not been run or results are still processing.</p>
            </CardContent>
          </Card>
        )}

        {/* AI Triage results */}
        {workflowResult?.triage && (
          <>
            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-sm font-semibold">AI Triage Result</CardTitle>
                  <RiskBadge level={workflowResult.triage.risk_level} size="sm" />
                </div>
              </CardHeader>
              <CardContent className="pt-0">
                <ConfidenceMeter confidence={workflowResult.triage.confidence} />
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Suspected Root Causes</CardTitle>
              </CardHeader>
              <CardContent className="pt-0">
                <ol className="space-y-2">
                  {workflowResult.triage.suspected_root_causes.map((cause, i) => (
                    <li key={i} className="flex items-start gap-2.5 text-sm">
                      <span className="flex-shrink-0 w-5 h-5 rounded-full bg-primary/10 text-primary text-xs font-bold flex items-center justify-center">{i + 1}</span>
                      {cause}
                    </li>
                  ))}
                </ol>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Recommended Steps</CardTitle>
              </CardHeader>
              <CardContent className="pt-0 space-y-1.5">
                {workflowResult.triage.recommended_next_steps.map((step, i) => (
                  <button
                    key={i}
                    onClick={() => toggleStep(i)}
                    className={cn(
                      'w-full flex items-start gap-2.5 text-left text-sm rounded-md p-1.5 transition-colors',
                      'hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1',
                      completedSteps.has(i) && 'text-muted-foreground'
                    )}
                    aria-pressed={completedSteps.has(i)}
                    aria-label={`Step ${i + 1}: ${step}`}
                  >
                    {completedSteps.has(i)
                      ? <CheckSquare className="h-4 w-4 flex-shrink-0 text-emerald-600 mt-0.5" aria-hidden="true" />
                      : <Square className="h-4 w-4 flex-shrink-0 text-muted-foreground/60 mt-0.5" aria-hidden="true" />}
                    <span className={completedSteps.has(i) ? 'line-through' : ''}>{step}</span>
                  </button>
                ))}
              </CardContent>
            </Card>

            {workflowResult.triage.safety_notes.length > 0 && (
              <Alert className="border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-200">
                <AlertTriangle className="h-4 w-4" />
                <AlertDescription>
                  <p className="font-semibold mb-1">Safety Notes</p>
                  <ul className="space-y-0.5 text-sm">
                    {workflowResult.triage.safety_notes.map((note, i) => <li key={i}>• {note}</li>)}
                  </ul>
                </AlertDescription>
              </Alert>
            )}

            {workflowResult.evidence?.missing_evidence && workflowResult.evidence.missing_evidence.length > 0 && (
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Evidence Still Needed</CardTitle>
                </CardHeader>
                <CardContent className="pt-0 flex flex-wrap gap-2">
                  {workflowResult.evidence.missing_evidence.map((e, i) => (
                    <Badge key={i} variant="secondary" className="text-xs">{e.replace(/_/g, ' ')}</Badge>
                  ))}
                </CardContent>
              </Card>
            )}

            {workflowResult.escalation?.escalation_required && (
              <Alert variant="destructive">
                <ShieldAlert className="h-4 w-4" />
                <AlertDescription>
                  <p className="font-bold mb-1.5">Supervisor Approval Required</p>
                  <div className="flex flex-wrap gap-1 mb-3">
                    {workflowResult.escalation.reason_codes.map(code => (
                      <Badge key={code} variant="destructive" className="text-[10px] font-mono">{code}</Badge>
                    ))}
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => navigate(`/field/ticket/${ticketId}/wait`, { state: { result: workflowResult } })}
                    className="border-destructive text-destructive hover:bg-destructive/10 w-full"
                  >
                    View Escalation Status
                  </Button>
                </AlertDescription>
              </Alert>
            )}
          </>
        )}

        {/* Approval history */}
        {approvals.length > 0 && (
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Approval History</CardTitle>
            </CardHeader>
            <CardContent className="pt-0 space-y-3">
              {approvals.map((a, i) => (
                <div key={a.id}>
                  {i > 0 && <Separator className="mb-3" />}
                  <div className="pl-3 border-l-2 border-primary/30">
                    <p className="text-sm font-semibold">{a.action.toUpperCase()} — {a.supervisor_name}</p>
                    {a.notes && <p className="text-xs text-muted-foreground mt-0.5">{a.notes}</p>}
                    <p className="text-xs text-muted-foreground flex items-center gap-1 mt-1">
                      <Clock className="h-3 w-3" aria-hidden="true" />
                      {new Date(a.created_at).toLocaleString()}
                    </p>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        )}
      </PageContainer>
    </AppShell>
  )
}

