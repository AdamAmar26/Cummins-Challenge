import { useEffect, useState, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { Download, Search, ChevronDown, RefreshCw } from 'lucide-react'
import { fetchLogs } from '../../services/dataService'
import { SkeletonTable } from '../../components/Skeleton'
import type { DecisionLog } from '../../types'
import { AppShell } from '@/components/layout/AppShell'
import { TopBar } from '@/components/layout/TopBar'
import { BottomNav } from '@/components/layout/BottomNav'
import { PageContainer } from '@/components/layout/PageContainer'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { Separator } from '@/components/ui/separator'
import { useAuth } from '../../context/AuthContext'
import { useTheme } from '../../hooks/useTheme'
import { useOnlineStatus } from '../../hooks/useOnlineStatus'
import { cn } from '@/lib/utils'
import { BACKEND_BASE_URL } from '../../lib/backendUrl'
import { LayoutDashboard, ListChecks, FileText, Activity, BarChart3 } from 'lucide-react'

const SUPERVISOR_NAV = [
  { to: '/supervisor', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/supervisor/escalations', label: 'Approvals', icon: ListChecks },
  { to: '/supervisor/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/supervisor/audit', label: 'Audit Log', icon: FileText },
  { to: '/supervisor/live', label: 'Live Ops', icon: Activity },
]

const AGENT_NAMES = ['_all', 'KnowledgeAgent', 'EvidenceAgent', 'TriageAgent', 'EscalationAgent']
const STATUSES = ['_all', 'logged', 'pending_approval', 'approved', 'denied', 'info_requested']
const LIMIT = 50

const AGENT_BADGE_CLASS: Record<string, string> = {
  KnowledgeAgent: 'border-teal-300 bg-teal-50 text-teal-700 dark:border-teal-700 dark:bg-teal-950 dark:text-teal-300',
  EvidenceAgent: 'border-sky-300 bg-sky-50 text-sky-700 dark:border-sky-700 dark:bg-sky-950 dark:text-sky-300',
  TriageAgent: 'border-violet-300 bg-violet-50 text-violet-700 dark:border-violet-700 dark:bg-violet-950 dark:text-violet-300',
  EscalationAgent: 'border-amber-300 bg-amber-50 text-amber-700 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-300',
}

const STATUS_BADGE_CLASS: Record<string, string> = {
  logged: 'border-border bg-muted text-muted-foreground',
  pending_approval: 'border-amber-300 bg-amber-50 text-amber-700 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-300',
  approved: 'border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-700 dark:bg-emerald-950 dark:text-emerald-300',
  denied: 'border-destructive/40 bg-destructive/10 text-destructive',
  info_requested: 'border-sky-300 bg-sky-50 text-sky-700 dark:border-sky-700 dark:bg-sky-950 dark:text-sky-300',
}

function safeJsonFormat(raw: string): string {
  try { return JSON.stringify(JSON.parse(raw), null, 2) }
  catch { return raw ?? '' }
}

export default function AuditLog() {
  const navigate = useNavigate()
  const { user, logout } = useAuth()
  const { isDark, toggle: toggleTheme } = useTheme()
  const isOnline = useOnlineStatus()
  const [logs, setLogs] = useState<DecisionLog[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [expanded, setExpanded] = useState<Set<number>>(new Set())
  const [filter, setFilter] = useState({ agent_name: '_all', ticket_id: '', status: '_all' })
  const [offset, setOffset] = useState(0)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const result = await fetchLogs({ agent_name: filter.agent_name === '_all' ? undefined : filter.agent_name, ticket_id: filter.ticket_id || undefined, status: filter.status === '_all' ? undefined : filter.status, limit: LIMIT, offset })
      setLogs(result.logs)
      setTotal(result.total)
    } catch {}
    setLoading(false)
  }, [filter, offset])

  useEffect(() => { load() }, [load])

  const toggleExpanded = (id: number) => {
    setExpanded(prev => { const n = new Set(prev); if (n.has(id)) n.delete(id); else n.add(id); return n })
  }

  const exportCSV = () => {
    const base = BACKEND_BASE_URL || 'http://localhost:8000'
    window.open(`${base}/logs/export`, '_blank')
  }

  const totalPages = Math.ceil(total / LIMIT)
  const currentPage = Math.floor(offset / LIMIT) + 1

  return (
    <AppShell>
      <TopBar
        variant="supervisor"
        userName={user?.name ?? 'Supervisor'}
        onLogout={() => { logout(); navigate('/login') }}
        onThemeToggle={toggleTheme}
        isDarkMode={isDark}
        isOnline={isOnline}
      />

      <PageContainer hasBottomNav className="space-y-4 animate-content-reveal">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h1 className="text-xl font-bold tracking-tight">Audit Log</h1>
            <p className="text-sm text-muted-foreground">{total} decision records &middot; Full AI agent audit trail</p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={load} aria-label="Refresh" className="gap-1.5 cursor-pointer">
              <RefreshCw className={cn('h-3.5 w-3.5', loading && 'animate-spin')} aria-hidden="true" />
            </Button>
            <Button variant="outline" size="sm" onClick={exportCSV} className="gap-1.5 cursor-pointer">
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Export CSV
            </Button>
          </div>
        </div>

        {/* Filters */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="relative">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" aria-hidden="true" />
            <Input
              placeholder="Filter by ticket ID…"
              value={filter.ticket_id}
              onChange={e => setFilter(f => ({ ...f, ticket_id: e.target.value }))}
              className="pl-9"
              aria-label="Filter by ticket ID"
            />
          </div>
          <Select value={filter.agent_name} onValueChange={v => setFilter(f => ({ ...f, agent_name: v }))}>
            <SelectTrigger aria-label="Filter by agent"><SelectValue placeholder="All agents" /></SelectTrigger>
            <SelectContent>
              {AGENT_NAMES.map(a => <SelectItem key={a} value={a}>{a === '_all' ? 'All agents' : a}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={filter.status} onValueChange={v => setFilter(f => ({ ...f, status: v }))}>
            <SelectTrigger aria-label="Filter by status"><SelectValue placeholder="All statuses" /></SelectTrigger>
            <SelectContent>
              {STATUSES.map(s => <SelectItem key={s} value={s}>{s === '_all' ? 'All statuses' : s.replace(/_/g, ' ')}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>

        {loading && <SkeletonTable rows={5} />}

        {!loading && logs.length === 0 && (
          <Card>
            <CardContent className="py-10 text-center">
              <p className="text-muted-foreground text-sm">No log entries found.</p>
            </CardContent>
          </Card>
        )}

        <div className="space-y-2">
          {logs.map(log => {
            const isExpanded = expanded.has(log.id)
            return (
              <Collapsible key={log.id} open={isExpanded} onOpenChange={() => toggleExpanded(log.id)}>
                <Card>
                  <CollapsibleTrigger asChild>
                    <button
                      className={cn('w-full text-left rounded-t-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset')}
                      aria-expanded={isExpanded}
                    >
                      <CardContent className="pt-3 pb-3">
                        <div className="flex items-center gap-3 flex-wrap">
                          <span className="text-[11px] font-mono text-muted-foreground shrink-0">
                            {new Date(log.timestamp).toLocaleString()}
                          </span>
                          <Badge variant="outline" className={cn('text-[10px]', AGENT_BADGE_CLASS[log.agent_name] ?? 'border-border')}>
                            {log.agent_name}
                          </Badge>
                          <span className="text-xs font-mono text-muted-foreground truncate flex-1 min-w-0">{log.ticket_id}</span>
                          <Badge variant="outline" className={cn('text-[10px]', STATUS_BADGE_CLASS[log.status] ?? 'border-border')}>
                            {log.status.replace(/_/g, ' ')}
                          </Badge>
                          {log.confidence != null && (
                            <span className="text-xs font-medium tabular-nums">{Math.round((log.confidence ?? 0) * 100)}%</span>
                          )}
                          <ChevronDown className={cn('h-3.5 w-3.5 text-muted-foreground transition-transform ml-auto shrink-0', isExpanded && 'rotate-180')} aria-hidden="true" />
                        </div>
                      </CardContent>
                    </button>
                  </CollapsibleTrigger>
                  <CollapsibleContent>
                    <CardContent className="pt-0 space-y-3">
                      <Separator />
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div>
                          <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground mb-1.5">Input</p>
                          <pre className="text-[11px] bg-muted rounded-md p-3 overflow-auto max-h-40 whitespace-pre-wrap break-words">
                            {safeJsonFormat(log.input_json)}
                          </pre>
                        </div>
                        <div>
                          <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground mb-1.5">Output</p>
                          <pre className="text-[11px] bg-muted rounded-md p-3 overflow-auto max-h-40 whitespace-pre-wrap break-words">
                            {safeJsonFormat(log.output_json)}
                          </pre>
                        </div>
                      </div>
                    </CardContent>
                  </CollapsibleContent>
                </Card>
              </Collapsible>
            )
          })}
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between text-sm text-muted-foreground">
            <span>Page {currentPage} of {totalPages} ({total} records)</span>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={() => setOffset(Math.max(0, offset - LIMIT))} disabled={offset === 0}>Previous</Button>
              <Button variant="outline" size="sm" onClick={() => setOffset(offset + LIMIT)} disabled={offset + LIMIT >= total}>Next</Button>
            </div>
          </div>
        )}
      </PageContainer>

      <BottomNav items={SUPERVISOR_NAV} />
    </AppShell>
  )
}

