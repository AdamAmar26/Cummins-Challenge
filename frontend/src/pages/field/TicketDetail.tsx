import { useCallback, useEffect, useState } from 'react'
import { useParams, useLocation, useNavigate } from 'react-router-dom'
import {
  ChevronLeft, AlertTriangle, CheckSquare, Square, ShieldAlert, Clock, RefreshCw, FileSearch, Check,
  Activity, DollarSign, Cpu, Zap, TrendingUp, Package, User,
} from 'lucide-react'
import { fetchTicketDetail, fetchTicketWorkflowTimeline, fetchWorkflowLatest, patchTicket } from '../../services/dataService'
import { fetchPredictiveInsights, fetchCostEstimate } from '../../services/api'
import { useWebSocket } from '../../hooks/useWebSocket'
import { ConfidenceMeter } from '../../components/ConfidenceMeter'
import { RiskBadge } from '../../components/RiskBadge'
import { FaultPriorityBadge } from '../../components/FaultPriorityBadge'
import { StatusBadge } from '../../components/StatusBadge'
import { SkeletonCard } from '../../components/Skeleton'
import type {
  ServiceTicket, TicketStatus, WorkflowEventView, WorkflowLatestView, WorkflowResult,
  WsMessage, WsWorkflowEventMsg, PredictiveAgentOutput, CostEstimationOutput,
} from '../../types'
import { AppShell } from '@/components/layout/AppShell'
import { PageContainer } from '@/components/layout/PageContainer'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { cn } from '@/lib/utils'
import { getPartInventoryStatus } from '@/lib/mockDemoData'

export default function TicketDetail() {
  const { ticketId } = useParams<{ ticketId: string }>()
  const location = useLocation()
  const navigate = useNavigate()
  const isSupervisorView = location.pathname.startsWith('/supervisor')
  const backTo = isSupervisorView ? '/supervisor' : '/field'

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
  const [predictive, setPredictive] = useState<PredictiveAgentOutput | null>(null)
  const [costEstimate, setCostEstimate] = useState<CostEstimationOutput | null>(null)
  const [loadingPredictive, setLoadingPredictive] = useState(false)
  const [loadingCost, setLoadingCost] = useState(false)

  const passedResult = location.state?.result as WorkflowResult | undefined

  const loadAgentInsights = useCallback(async (
    evidence: Record<string, unknown>,
    faultCodes: string[],
    equipmentId?: string | null,
    riskLevel?: string,
    rootCauses?: string[],
  ) => {
    setLoadingPredictive(true)
    setLoadingCost(true)
    try {
      const [pred, cost] = await Promise.allSettled([
        fetchPredictiveInsights({ evidence, equipment_id: equipmentId, fault_codes: faultCodes }),
        fetchCostEstimate({ fault_codes: faultCodes, suspected_root_causes: rootCauses, risk_level: riskLevel }),
      ])
      if (pred.status === 'fulfilled') setPredictive(pred.value)
      if (cost.status === 'fulfilled') setCostEstimate(cost.value)
    } finally {
      setLoadingPredictive(false)
      setLoadingCost(false)
    }
  }, [])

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
      let latestData: WorkflowLatestView | null = null
      try {
        latestData = await fetchWorkflowLatest(ticketId)
        setLatest(latestData)
        if (latestData.ticket) setTicket(latestData.ticket)
      } catch { /* non-fatal */ }
      try {
        const timelineData = await fetchTicketWorkflowTimeline(ticketId)
        setTimelineWorkflowId(timelineData.workflow_id)
        setTimelineEvents(timelineData.events)
      } catch { /* non-fatal */ }
      // Load predictive + cost insights if triage data is available
      const triageOut = latestData?.outputs?.triage
      if (triageOut) {
        const evidence = (() => { try { return JSON.parse(ticketData.ticket.evidence_json || '{}') as Record<string, unknown> } catch { return {} } })()
        const faultCodes = (evidence.fault_codes as string[] | undefined) ?? []
        void loadAgentInsights(
          evidence,
          faultCodes,
          ticketData.ticket.equipment_id,
          triageOut.risk_level,
          triageOut.suspected_root_causes,
        )
      }
    } finally { setLoading(false) }
  }, [ticketId])

  useEffect(() => { void load() }, [load])

  // When workflow was started in background (startWorkflow), poll until TRIAGING completes
  useEffect(() => {
    if (!ticketId || ticket?.status !== 'TRIAGING') return
    const poll = async () => {
      try {
        const data = await fetchWorkflowLatest(ticketId)
        setLatest(data)
        if (data.ticket) setTicket(data.ticket)
      } catch {
        // ignore poll errors
      }
    }
    const interval = setInterval(poll, 2000)
    return () => clearInterval(interval)
  }, [ticketId, ticket?.status])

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
      knowledge: latest.outputs?.knowledge ?? null,
      evidence: latest.outputs?.evidence ?? null,
      triage: latest.outputs?.triage ?? null,
      escalation: latest.outputs?.escalation ?? { escalation_required: false, reason_codes: [], required_role: 'none', approval_required_for_actions: [] },
      status: ticket?.status ?? '',
      next_action: '',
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
        <Button variant="ghost" size="icon" onClick={() => navigate(backTo)} aria-label="Back to dashboard" className="h-9 w-9">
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
                ? <Button variant="outline" onClick={() => navigate(backTo)} className="gap-1.5"><ChevronLeft className="h-4 w-4" />Dashboard</Button>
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
        {/* Lifecycle Stepper */}
        {ticket && (
          <Card>
            <CardContent className="pt-5 pb-4">
              <div className="flex items-center justify-between mb-4">
                <StatusBadge status={ticket.status} />
                <Badge
                  variant="outline"
                  className={cn(
                    'text-[10px] font-semibold uppercase',
                    ticket.priority === 'high'
                      ? 'border-destructive/40 bg-destructive/10 text-destructive'
                      : ticket.priority === 'medium'
                      ? 'border-amber-300 bg-amber-50 text-amber-700 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-300'
                      : 'border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                  )}
                >
                  {ticket.priority} priority
                </Badge>
              </div>
              {(() => {
                const STEPS: { status: TicketStatus; label: string }[] = [
                  { status: 'DRAFT', label: 'Filed' },
                  { status: 'TRIAGING', label: 'AI Triage' },
                  { status: 'PENDING_APPROVAL', label: 'Review' },
                  { status: 'APPROVED', label: 'Approved' },
                  { status: 'IN_PROGRESS', label: 'In Progress' },
                  { status: 'RESOLVED', label: 'Resolved' },
                ]
                const ORDER = ['DRAFT', 'COLLECTING_EVIDENCE', 'TRIAGING', 'PENDING_APPROVAL', 'APPROVED', 'IN_PROGRESS', 'RESOLVED']
                const currentIdx = ORDER.indexOf(ticket.status)
                return (
                  <div className="flex items-center gap-0">
                    {STEPS.map((step, i) => {
                      const stepIdx = ORDER.indexOf(step.status)
                      const isCompleted = currentIdx > stepIdx
                      const isCurrent = ticket.status === step.status || (step.status === 'DRAFT' && ticket.status === 'COLLECTING_EVIDENCE')
                      return (
                        <div key={step.status} className="flex items-center flex-1 last:flex-none">
                          <div className="flex flex-col items-center gap-1">
                            <div className={cn(
                              'w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold transition-colors',
                              isCompleted ? 'bg-emerald-500 text-white' :
                              isCurrent ? 'bg-primary text-primary-foreground ring-2 ring-primary/30' :
                              'bg-muted text-muted-foreground'
                            )}>
                              {isCompleted ? <Check className="h-3.5 w-3.5" /> : i + 1}
                            </div>
                            <span className={cn('text-[9px] font-medium text-center leading-tight', isCurrent ? 'text-foreground' : 'text-muted-foreground')}>
                              {step.label}
                            </span>
                          </div>
                          {i < STEPS.length - 1 && (
                            <div className={cn('h-0.5 flex-1 mx-1 rounded-full', isCompleted ? 'bg-emerald-500' : 'bg-muted')} />
                          )}
                        </div>
                      )
                    })}
                  </div>
                )
              })()}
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
            {isSupervisorView && ticket?.assigned_tech && (
              <p className="text-xs text-muted-foreground mt-2 flex items-center gap-1">
                <User className="h-3 w-3" aria-hidden="true" />
                Submitted by <span className="font-medium text-foreground">{ticket.assigned_tech}</span>
              </p>
            )}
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
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <CardTitle className="text-sm font-semibold">AI Triage Result</CardTitle>
                  <div className="flex items-center gap-2">
                    <FaultPriorityBadge riskLevel={workflowResult.triage.risk_level} size="sm" />
                    <RiskBadge level={workflowResult.triage.risk_level} size="sm" />
                  </div>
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
                  {(workflowResult.triage.suspected_root_causes ?? []).map((cause, i) => (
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
                {(workflowResult.triage.recommended_next_steps ?? []).map((step, i) => (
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

            {(workflowResult.triage.safety_notes ?? []).length > 0 && (
              <Alert className="border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-200">
                <AlertTriangle className="h-4 w-4" />
                <AlertDescription>
                  <p className="font-semibold mb-1">Safety Notes</p>
                  <ul className="space-y-0.5 text-sm">
                    {(workflowResult.triage.safety_notes ?? []).map((note, i) => <li key={i}>• {note}</li>)}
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
                    {(workflowResult.escalation.reason_codes ?? []).map(code => (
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

        {/* Predictive Maintenance Insights */}
        {(loadingPredictive || predictive) && (
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center gap-2">
                <Activity className="h-4 w-4 text-primary" aria-hidden="true" />
                <CardTitle className="text-sm font-semibold">Predictive Maintenance Insights</CardTitle>
                {predictive && (
                  <Badge
                    variant="outline"
                    className={cn(
                      'ml-auto text-[10px] font-semibold uppercase',
                      predictive.overall_health === 'critical' ? 'border-destructive/40 bg-destructive/10 text-destructive' :
                      predictive.overall_health === 'poor' ? 'border-amber-300 bg-amber-50 text-amber-700 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-300' :
                      predictive.overall_health === 'fair' ? 'border-yellow-300 bg-yellow-50 text-yellow-700' :
                      'border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                    )}
                  >
                    {predictive.overall_health} health
                  </Badge>
                )}
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                Open-source AI agent analyzing sensor thresholds, maintenance schedules, and fault history
              </p>
            </CardHeader>
            <CardContent className="pt-0">
              {loadingPredictive && !predictive && (
                <div className="flex items-center gap-2 text-xs text-muted-foreground py-2">
                  <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                  Running predictive analysis…
                </div>
              )}
              {predictive && (
                <div className="space-y-3">
                  {predictive.estimated_days_to_failure != null && (
                    <div className="flex items-center gap-2 p-2.5 rounded-md bg-destructive/10 border border-destructive/20">
                      <TrendingUp className="h-4 w-4 text-destructive flex-shrink-0" />
                      <span className="text-sm font-medium text-destructive">
                        Estimated time to failure: ~{predictive.estimated_days_to_failure} days
                      </span>
                    </div>
                  )}
                  {(predictive.findings ?? []).map((finding, i) => (
                    <div key={i} className={cn(
                      'p-2.5 rounded-md border-l-2 text-sm',
                      finding.severity === 'critical' ? 'border-l-destructive bg-destructive/5' :
                      finding.severity === 'high' ? 'border-l-amber-500 bg-amber-50/50 dark:bg-amber-950/20' :
                      finding.severity === 'medium' ? 'border-l-yellow-400 bg-yellow-50/50 dark:bg-yellow-950/20' :
                      'border-l-emerald-400 bg-emerald-50/50 dark:bg-emerald-950/20'
                    )}>
                      <div className="flex items-center gap-2 mb-0.5">
                        <Badge variant="outline" className="text-[9px] font-mono uppercase py-0">{finding.category.replace(/_/g, ' ')}</Badge>
                        <span className="font-semibold">{finding.title}</span>
                      </div>
                      <p className="text-xs text-muted-foreground">{finding.detail}</p>
                      <p className="text-xs font-medium mt-1">→ {finding.recommended_action}</p>
                    </div>
                  ))}
                  {(predictive.findings ?? []).length === 0 && (
                    <p className="text-sm text-muted-foreground">No critical predictive findings detected.</p>
                  )}
                  {(predictive.proactive_recommendations ?? []).length > 0 && (
                    <div className="mt-2">
                      <p className="text-xs font-semibold uppercase text-muted-foreground mb-1.5">Proactive Recommendations</p>
                      <ul className="space-y-1">
                        {(predictive.proactive_recommendations ?? []).map((rec, i) => (
                          <li key={i} className="flex items-start gap-2 text-xs">
                            <Zap className="h-3.5 w-3.5 text-primary flex-shrink-0 mt-0.5" />
                            {rec}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* Parts & Cost Estimation */}
        {(loadingCost || costEstimate) && (
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center gap-2">
                <DollarSign className="h-4 w-4 text-primary" aria-hidden="true" />
                <CardTitle className="text-sm font-semibold">Parts & Cost Estimate</CardTitle>
                {costEstimate && (
                  <Badge variant="outline" className="ml-auto text-[10px] font-mono">
                    {costEstimate.confidence} confidence
                  </Badge>
                )}
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                Rule-based agent matching fault codes to Cummins service parts catalog
              </p>
            </CardHeader>
            <CardContent className="pt-0">
              {loadingCost && !costEstimate && (
                <div className="flex items-center gap-2 text-xs text-muted-foreground py-2">
                  <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                  Estimating repair costs…
                </div>
              )}
              {costEstimate && (
                <div className="space-y-3">
                  {/* Cost summary */}
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { label: 'Parts', value: `$${(costEstimate.parts_cost_usd ?? 0).toLocaleString()}` },
                      { label: 'Labor', value: `$${(costEstimate.labor_cost_usd ?? 0).toLocaleString()}` },
                      { label: 'Total', value: `$${(costEstimate.total_estimated_cost_usd ?? 0).toLocaleString()}`, highlight: true },
                    ].map(item => (
                      <div key={item.label} className={cn(
                        'rounded-md p-2.5 text-center',
                        item.highlight ? 'bg-primary/10 border border-primary/20' : 'bg-muted/50'
                      )}>
                        <p className="text-xs text-muted-foreground">{item.label}</p>
                        <p className={cn('text-base font-bold tabular-nums', item.highlight && 'text-primary')}>{item.value}</p>
                      </div>
                    ))}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {(costEstimate.labor_hours_total ?? 0).toFixed(1)} hrs labor @ ${costEstimate.labor_rate_per_hour ?? 125}/hr
                  </p>
                  {/* Parts list */}
                  {costEstimate.matched_parts.length > 0 && (
                    <div>
                      {(() => {
                        const parts = costEstimate.matched_parts ?? []
                        const inStockCount = parts.filter(p => {
                          const pn = p.part_numbers?.[0]
                          if (!pn) return false
                          const inv = getPartInventoryStatus(pn)
                          return inv && (inv.status === 'in_stock' || inv.status === 'low_stock')
                        }).length
                        return (
                          <>
                            <p className="text-xs font-semibold uppercase text-muted-foreground mb-1">
                              Estimated Parts
                            </p>
                            <p className="text-[11px] text-muted-foreground mb-2">
                              {inStockCount} of {parts.length} parts in stock
                            </p>
                            <div className="space-y-2">
                              {parts.map((part, i) => {
                                const pn = part.part_numbers?.[0]
                                const inv = pn ? getPartInventoryStatus(pn) : null
                                const statusLabel = inv?.status === 'in_stock' ? 'In Stock' : inv?.status === 'low_stock' ? 'Low Stock' : inv?.status === 'out_of_stock' ? 'Order' : null
                                const statusClass = inv?.status === 'in_stock'
                                  ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300'
                                  : inv?.status === 'low_stock'
                                  ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300'
                                  : inv?.status === 'out_of_stock'
                                  ? 'bg-muted text-muted-foreground'
                                  : ''
                                return (
                                  <div key={i} className="flex items-start justify-between gap-2 py-1.5 border-b border-border last:border-0">
                                    <div className="flex-1 min-w-0">
                                      <div className="flex items-center gap-1.5 flex-wrap">
                                        <Package className="h-3 w-3 text-muted-foreground flex-shrink-0" />
                                        <span className="text-xs font-medium truncate">{part.part_name}</span>
                                        {statusLabel && (
                                          <span className={cn('text-[10px] font-medium px-1.5 py-0.5 rounded shrink-0', statusClass)}>
                                            {statusLabel}
                                          </span>
                                        )}
                                      </div>
                                      {part.part_numbers.length > 0 && (
                                        <p className="text-[10px] text-muted-foreground font-mono mt-0.5">#{part.part_numbers[0]}</p>
                                      )}
                                      {part.notes && <p className="text-[10px] text-muted-foreground mt-0.5">{part.notes}</p>}
                                    </div>
                                    <div className="text-right flex-shrink-0">
                                      <p className="text-xs font-semibold">${(part.unit_cost_usd * part.quantity).toLocaleString()}</p>
                                      <p className="text-[10px] text-muted-foreground">{part.labor_hours}h labor</p>
                                    </div>
                                  </div>
                                )
                              })}
                            </div>
                          </>
                        )
                      })()}
                    </div>
                  )}
                  {(costEstimate.notes ?? []).length > 0 && (
                    <ul className="space-y-0.5">
                      {(costEstimate.notes ?? []).map((n, i) => (
                        <li key={i} className="text-xs text-muted-foreground">• {n}</li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* Telematics source badge */}
        {ticket?.source === 'telematics' && (
          <Alert className="border-primary/30 bg-primary/5">
            <Cpu className="h-4 w-4 text-primary" />
            <AlertDescription className="text-sm">
              <span className="font-semibold">Auto-ingested via Telematics</span> — This ticket was automatically created
              by the Cummins Connected Solutions telematics integration when sensor alarm thresholds were breached.
              {ticket.equipment_id && <span className="ml-1 font-mono text-xs">Equipment: {ticket.equipment_id}</span>}
            </AlertDescription>
          </Alert>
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

