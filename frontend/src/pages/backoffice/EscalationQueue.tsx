import { useEffect, useState, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { CheckCircle, XCircle, HelpCircle, ChevronDown, ChevronUp, RefreshCw } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { fetchPendingApprovals, submitApproval } from '../../services/dataService'
import { FaultPriorityBadge } from '../../components/FaultPriorityBadge'
import { ConfidenceMeter } from '../../components/ConfidenceMeter'
import { SkeletonCard } from '../../components/Skeleton'
import type { PendingApprovalView, ApprovalAction } from '../../types'
import { AppShell } from '@/components/layout/AppShell'
import { TopBar } from '@/components/layout/TopBar'
import { BottomNav } from '@/components/layout/BottomNav'
import { PageContainer } from '@/components/layout/PageContainer'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { Badge } from '@/components/ui/badge'
import { useTheme } from '../../hooks/useTheme'
import { useOnlineStatus } from '../../hooks/useOnlineStatus'
import { cn } from '@/lib/utils'
import { LayoutDashboard, ListChecks, FileText, Activity, User, BarChart3 } from 'lucide-react'

const SUPERVISOR_NAV = [
  { to: '/supervisor', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/supervisor/escalations', label: 'Approvals', icon: ListChecks },
  { to: '/supervisor/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/supervisor/audit', label: 'Audit Log', icon: FileText },
  { to: '/supervisor/live', label: 'Live Ops', icon: Activity },
]

interface ApprovalState {
  [logId: number]: { action: ApprovalAction | null; notes: string; submitting: boolean; done: boolean }
}

export default function EscalationQueue() {
  const navigate = useNavigate()
  const { user, logout } = useAuth()
  const { isDark, toggle: toggleTheme } = useTheme()
  const isOnline = useOnlineStatus()
  const [items, setItems] = useState<PendingApprovalView[]>([])
  const [expanded, setExpanded] = useState<Set<number>>(new Set())
  const [listExpanded, setListExpanded] = useState(false)
  const [approvalState, setApprovalState] = useState<ApprovalState>({})
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const data = await fetchPendingApprovals()
      setItems(data)
      const initial: ApprovalState = {}
      data.forEach(item => { initial[item.log.id] = { action: null, notes: '', submitting: false, done: false } })
      setApprovalState(initial)
    } catch {}
    setLoading(false)
  }, [])

  useEffect(() => { load() }, [load])

  const toggleExpanded = (id: number) => {
    setExpanded(prev => { const n = new Set(prev); if (n.has(id)) n.delete(id); else n.add(id); return n })
  }

  const setAction = (logId: number, action: ApprovalAction) =>
    setApprovalState(prev => ({ ...prev, [logId]: { ...prev[logId], action } }))

  const setNotes = (logId: number, notes: string) =>
    setApprovalState(prev => ({ ...prev, [logId]: { ...prev[logId], notes } }))

  const submit = async (logId: number) => {
    const state = approvalState[logId]
    if (!state?.action || !user) return
    setApprovalState(prev => ({ ...prev, [logId]: { ...prev[logId], submitting: true } }))
    try {
      await submitApproval(logId, { supervisor_id: user.id, supervisor_name: user.name, action: state.action, notes: state.notes || undefined })
      setApprovalState(prev => ({ ...prev, [logId]: { ...prev[logId], submitting: false, done: true } }))
      setTimeout(() => load(), 500)
    } catch {
      setApprovalState(prev => ({ ...prev, [logId]: { ...prev[logId], submitting: false } }))
    }
  }

  const activeItems = items.filter(item => !approvalState[item.log.id]?.done)
  const INITIAL_ESCALATIONS_SHOWN = 3
  const visibleItems = listExpanded ? activeItems : activeItems.slice(0, INITIAL_ESCALATIONS_SHOWN)
  const hasMoreItems = activeItems.length > INITIAL_ESCALATIONS_SHOWN
  const hiddenItemsCount = activeItems.length - INITIAL_ESCALATIONS_SHOWN

  return (
    <AppShell>
      <TopBar
        variant="supervisor"
        userName={user?.name ?? 'Supervisor'}
        onLogout={() => { logout(); navigate('/login') }}
        onThemeToggle={toggleTheme}
        isDarkMode={isDark}
        isOnline={isOnline}
        notificationCount={activeItems.length}
      />

      <PageContainer hasBottomNav className="space-y-4 animate-content-reveal">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold tracking-tight">Escalation Queue</h1>
            <p className="text-sm text-muted-foreground mt-0.5">
              {activeItems.length} pending approval{activeItems.length !== 1 ? 's' : ''} requiring supervisor review
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={load} aria-label="Refresh queue" className="gap-1.5 cursor-pointer">
            <RefreshCw className={cn('h-3.5 w-3.5', loading && 'animate-spin')} aria-hidden="true" />
            Refresh
          </Button>
        </div>

        {loading && <><SkeletonCard /><SkeletonCard /></>}

        {!loading && activeItems.length === 0 && (
          <Card>
            <CardContent className="py-12 text-center space-y-2">
              <CheckCircle className="h-12 w-12 mx-auto text-emerald-500/40" aria-hidden="true" />
              <p className="font-medium">All clear — no pending approvals</p>
              <p className="text-sm text-muted-foreground">New escalations will appear here when field techs submit high-risk tickets.</p>
            </CardContent>
          </Card>
        )}

        {visibleItems.map(item => {
          const state = approvalState[item.log.id]
          const isExpanded = expanded.has(item.log.id)

          return (
            <Collapsible key={item.log.id} open={isExpanded} onOpenChange={() => toggleExpanded(item.log.id)}>
              <Card className={cn('border', item.triage?.risk_level === 'high' ? 'border-destructive/40' : 'border-amber-300 dark:border-amber-700')}>
                <CollapsibleTrigger asChild>
                  <button
                    className={cn(
                      'w-full text-left',
                      'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 rounded-t-md'
                    )}
                    aria-expanded={isExpanded}
                    aria-controls={`escalation-${item.log.id}`}
                  >
                    <CardHeader className="pb-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-[11px] font-mono text-muted-foreground">{item.ticket?.ticket_id ?? item.log.ticket_id}</p>
                          <CardTitle className="text-base font-semibold mt-0.5 line-clamp-2">{item.ticket?.issue_text ?? '(no description)'}</CardTitle>
                          <p className="text-xs text-muted-foreground mt-1">
                            {new Date(item.log.timestamp).toLocaleString()}
                          </p>
                          {item.ticket?.assigned_tech && (
                            <p className="text-xs text-muted-foreground mt-0.5 flex items-center gap-1">
                              <User className="h-3 w-3" aria-hidden="true" />
                              Submitted by <span className="font-medium text-foreground">{item.ticket.assigned_tech}</span>
                            </p>
                          )}
                        </div>
                        <div className="flex items-center gap-2 flex-shrink-0">
                          <FaultPriorityBadge riskLevel={(item.triage?.risk_level ?? 'unknown') as import('../../types').RiskLevel} size="sm" />
                          <ChevronDown className={cn('h-4 w-4 text-muted-foreground transition-transform', isExpanded && 'rotate-180')} aria-hidden="true" />
                        </div>
                      </div>
                    </CardHeader>
                  </button>
                </CollapsibleTrigger>

                <CollapsibleContent id={`escalation-${item.log.id}`}>
                  <CardContent className="pt-0 space-y-4">
                    {item.triage && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-3 rounded-md bg-muted/30">
                        <ConfidenceMeter confidence={item.triage.confidence} />
                        <div className="space-y-1">
                          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">AI Reasoning</p>
                          <ul className="space-y-0.5">
                            {item.triage.suspected_root_causes.slice(0, 2).map((c, i) => (
                              <li key={i} className="text-sm">• {c}</li>
                            ))}
                          </ul>
                        </div>
                      </div>
                    )}

                    {item.escalation?.reason_codes && item.escalation.reason_codes.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {item.escalation.reason_codes.map((code: string) => (
                          <Badge key={code} variant="outline" className="text-[10px] font-mono border-destructive/40 text-destructive">{code}</Badge>
                        ))}
                      </div>
                    )}

                    {/* Action selector */}
                    <div className="space-y-2">
                      <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Decision</p>
                      <div className="grid grid-cols-3 gap-2">
                        {([
                          { action: 'approved' as ApprovalAction, label: 'Approve', icon: CheckCircle, cls: 'border-emerald-400 bg-emerald-50 text-emerald-700 dark:border-emerald-600 dark:bg-emerald-950 dark:text-emerald-300' },
                          { action: 'denied' as ApprovalAction, label: 'Deny', icon: XCircle, cls: 'border-destructive/60 bg-destructive/10 text-destructive' },
                          { action: 'info_requested' as ApprovalAction, label: 'Request Info', icon: HelpCircle, cls: 'border-sky-400 bg-sky-50 text-sky-700 dark:border-sky-600 dark:bg-sky-950 dark:text-sky-300' },
                        ]).map(({ action, label, icon: Icon, cls }) => (
                          <button
                            key={action}
                            type="button"
                            onClick={() => setAction(item.log.id, action)}
                            aria-pressed={state?.action === action}
                            className={cn(
                              'flex flex-col items-center gap-1 rounded-md border p-2.5 text-xs font-semibold transition-colors',
                              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1',
                              state?.action === action ? cls : 'border-border text-muted-foreground hover:border-foreground/30 hover:text-foreground'
                            )}
                          >
                            <Icon className="h-4 w-4" aria-hidden="true" />
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label htmlFor={`notes-${item.log.id}`} className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                        Notes {state?.action === 'info_requested' && <span className="text-destructive">*</span>}
                      </label>
                      <Textarea
                        id={`notes-${item.log.id}`}
                        rows={2}
                        placeholder="Supervisor notes…"
                        value={state?.notes ?? ''}
                        onChange={e => setNotes(item.log.id, e.target.value)}
                        className="resize-none text-sm"
                      />
                    </div>

                    <Button
                      onClick={() => submit(item.log.id)}
                      disabled={!state?.action || state.submitting}
                      className="w-full gap-2 cursor-pointer"
                    >
                      {state?.submitting ? 'Submitting…' : `Submit ${state?.action ? state.action.replace(/_/g, ' ') : 'Decision'}`}
                    </Button>
                  </CardContent>
                </CollapsibleContent>
              </Card>
            </Collapsible>
          )
        })}
        {hasMoreItems && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setListExpanded(prev => !prev)}
            className="w-full gap-1.5 text-muted-foreground cursor-pointer"
            aria-expanded={listExpanded}
          >
            {listExpanded ? (
              <>
                <ChevronUp className="h-4 w-4" aria-hidden="true" />
                Show less
              </>
            ) : (
              <>
                <ChevronDown className="h-4 w-4" aria-hidden="true" />
                Show {hiddenItemsCount} more approval{hiddenItemsCount !== 1 ? 's' : ''}
              </>
            )}
          </Button>
        )}
      </PageContainer>

      <BottomNav items={SUPERVISOR_NAV} />
    </AppShell>
  )
}

