import { useEffect, useState } from 'react'
import { useParams, useLocation, useNavigate } from 'react-router-dom'
import { ChevronLeft, Clock, CheckCircle, XCircle, HelpCircle } from 'lucide-react'
import { useWebSocket } from '../../hooks/useWebSocket'
import { ConfidenceMeter } from '../../components/ConfidenceMeter'
import { RiskBadge } from '../../components/RiskBadge'
import type { WsMessage, WsApprovalMsg, WorkflowResult } from '../../types'
import { AppShell } from '@/components/layout/AppShell'
import { PageContainer } from '@/components/layout/PageContainer'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'

const REASON_LABELS: Record<string, string | ((pct: string) => string)> = {
  LOW_CONFIDENCE: (pct: string) => `AI confidence is ${pct}% (below 80% threshold)`,
  CONFIDENCE_FLOOR_BREACH: () => 'AI confidence is critically low (below 30% floor) — mandatory human review',
  HIGH_RISK: () => 'Risk level classified as HIGH',
  SAFETY_ACTION: () => 'Recommended steps include safety-critical actions',
  LLM_UNAVAILABLE: () => 'AI service unavailable — all tickets are escalated until service is restored',
}

export default function EscalationWait() {
  const { ticketId } = useParams<{ ticketId: string }>()
  const location = useLocation()
  const navigate = useNavigate()
  const result = location.state?.result as WorkflowResult | undefined

  const [approvalMsg, setApprovalMsg] = useState<WsApprovalMsg | null>(null)
  const [elapsed, setElapsed] = useState(0)

  useEffect(() => {
    const timer = setInterval(() => setElapsed(s => s + 1), 1000)
    return () => clearInterval(timer)
  }, [])

  useWebSocket('tech', (msg: WsMessage) => {
    if (msg.type === 'APPROVAL_UPDATE') {
      const approval = msg as WsApprovalMsg
      if (approval.ticket_id === ticketId) setApprovalMsg(approval)
    }
  })

  const formatElapsed = (s: number) => {
    const m = Math.floor(s / 60)
    return m > 0 ? `${m}m ${s % 60}s` : `${s}s`
  }

  const triage = result?.triage
  const pct = triage ? Math.round(triage.confidence * 100) : 0

  return (
    <AppShell>
      <header className="sticky top-0 z-50 border-b border-border bg-background/95 backdrop-blur">
        <div className="flex h-14 items-center gap-3 px-4">
          <Button variant="ghost" size="icon" onClick={() => navigate('/field')} aria-label="Back to dashboard" className="h-9 w-9">
            <ChevronLeft className="h-5 w-5" aria-hidden="true" />
          </Button>
          <div className="flex-1 min-w-0">
            <p className="text-xs text-muted-foreground">Escalation</p>
            <p className="text-sm font-bold font-mono truncate">{ticketId}</p>
          </div>
        </div>
      </header>

      <PageContainer as="main" className="space-y-5 animate-content-reveal max-w-lg">
        {!approvalMsg ? (
          <>
            {/* Waiting state */}
            <Card>
              <CardContent className="pt-8 pb-8 text-center space-y-3">
                <div
                  className="relative inline-flex items-center justify-center w-16 h-16 rounded-full border-4 border-amber-200 mx-auto"
                  aria-live="polite"
                  aria-label={`Awaiting supervisor approval. Waiting: ${formatElapsed(elapsed)}`}
                >
                  <Clock className="h-7 w-7 text-amber-500 animate-pulse-dot" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="text-lg font-bold">Awaiting Supervisor Approval</h2>
                  <p className="text-sm text-muted-foreground mt-1">Your supervisor has been notified. Stay on site.</p>
                </div>
                <p className="text-xs text-muted-foreground">
                  Waiting: <span className="font-mono font-bold tabular-nums">{formatElapsed(elapsed)}</span>
                </p>
              </CardContent>
            </Card>

            {triage && result?.escalation && (
              <>
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Why Escalated</CardTitle>
                  </CardHeader>
                  <CardContent className="pt-0 space-y-2">
                    {(result.escalation.reason_codes ?? []).map(code => (
                      <div key={code} className="flex items-start gap-2">
                        <span className="w-2 h-2 rounded-full bg-destructive mt-1.5 flex-shrink-0" aria-hidden="true" />
                        <span className="text-sm">
                          {typeof REASON_LABELS[code] === 'function'
                            ? (REASON_LABELS[code] as (p: string) => string)(String(pct))
                            : code}
                        </span>
                      </div>
                    ))}
                  </CardContent>
                </Card>

                <Card>
                  <CardContent className="pt-4 space-y-3">
                    <ConfidenceMeter confidence={triage.confidence} />
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="pb-2">
                    <div className="flex items-center justify-between">
                      <CardTitle className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">AI Assessment</CardTitle>
                      <RiskBadge level={triage.risk_level} size="sm" />
                    </div>
                  </CardHeader>
                  <CardContent className="pt-0 space-y-1">
                    {triage.suspected_root_causes.slice(0, 2).map((c, i) => (
                      <p key={i} className="text-sm">• {c}</p>
                    ))}
                  </CardContent>
                </Card>
              </>
            )}

            <Alert className="border-sky-300 bg-sky-50 text-sky-900 dark:border-sky-700 dark:bg-sky-950 dark:text-sky-200">
              <AlertDescription className="text-sm">
                <strong>While you wait:</strong> Keep the area safe. Do not restart the engine or perform any repairs until supervisor approval is received. Document any changes in engine condition.
              </AlertDescription>
            </Alert>
          </>
        ) : (
          /* Decision received */
          <div className="space-y-5">
            <Card className={cn(
              'text-center',
              approvalMsg.action === 'approved' ? 'border-emerald-300 dark:border-emerald-700' :
              approvalMsg.action === 'denied' ? 'border-destructive/40' :
              'border-sky-300 dark:border-sky-700'
            )}>
              <CardContent className="pt-8 pb-8 space-y-3">
                {approvalMsg.action === 'approved' && <CheckCircle className="h-14 w-14 mx-auto text-emerald-600" aria-hidden="true" />}
                {approvalMsg.action === 'denied' && <XCircle className="h-14 w-14 mx-auto text-destructive" aria-hidden="true" />}
                {approvalMsg.action === 'info_requested' && <HelpCircle className="h-14 w-14 mx-auto text-sky-600" aria-hidden="true" />}
                <div>
                  <h2 className="text-xl font-bold" aria-live="assertive">
                    {approvalMsg.action === 'approved' && 'Approved — Proceed'}
                    {approvalMsg.action === 'denied' && 'Denied — Hold'}
                    {approvalMsg.action === 'info_requested' && 'More Info Needed'}
                  </h2>
                  <p className="text-sm text-muted-foreground mt-1">
                    Reviewed by <strong>{approvalMsg.supervisor}</strong>
                  </p>
                </div>
                <Badge variant={approvalMsg.action === 'approved' ? 'default' : approvalMsg.action === 'denied' ? 'destructive' : 'secondary'}>
                  {approvalMsg.action.replace(/_/g, ' ').toUpperCase()}
                </Badge>
              </CardContent>
            </Card>

            {approvalMsg.notes && (
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Supervisor Notes</CardTitle>
                </CardHeader>
                <CardContent className="pt-0">
                  <p className="text-sm">{approvalMsg.notes}</p>
                </CardContent>
              </Card>
            )}

            <Button onClick={() => navigate(`/field/ticket/${ticketId}`)} className="w-full">
              View Full Ticket
            </Button>
            <Button variant="outline" onClick={() => navigate('/field')} className="w-full">
              Back to Dashboard
            </Button>
          </div>
        )}
      </PageContainer>
    </AppShell>
  )
}
