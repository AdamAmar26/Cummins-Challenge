import { useEffect, useState, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  LayoutDashboard, ListChecks, FileText, Activity, RefreshCw, BarChart3,
  AlertTriangle, MapPin, Cpu, Sparkles, Download, Package,
} from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import {
  MOCK_RESOLUTION_TREND,
  MOCK_ESCALATION_BY_LOCATION,
  MOCK_RISK_DISTRIBUTION,
  MOCK_PREDICTIVE_ALERTS_LIST,
  MOCK_AI_SUMMARY,
  MOCK_FLEET_ALARMS_BY_LOCATION,
  MOCK_EQUIPMENT_HEALTH,
  MOCK_INVENTORY,
  MOCK_INVENTORY_PART_NAMES,
} from '@/lib/mockDemoData'
import { AppShell } from '@/components/layout/AppShell'
import { TopBar } from '@/components/layout/TopBar'
import { BottomNav } from '@/components/layout/BottomNav'
import { PageContainer } from '@/components/layout/PageContainer'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { useTheme } from '../../hooks/useTheme'
import { useOnlineStatus } from '../../hooks/useOnlineStatus'
import { cn } from '@/lib/utils'
import { BACKEND_BASE_URL } from '@/lib/backendUrl'

const SUPERVISOR_NAV = [
  { to: '/supervisor', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/supervisor/escalations', label: 'Approvals', icon: ListChecks },
  { to: '/supervisor/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/supervisor/audit', label: 'Audit Log', icon: FileText },
  { to: '/supervisor/live', label: 'Live Ops', icon: Activity },
]

function Sparkline({ values, colorClass }: { values: number[]; colorClass: string }) {
  if (!values.length) return <div className="h-12 rounded bg-muted" />
  const w = 200, h = 48
  const min = Math.min(...values), max = Math.max(...values), range = max - min || 1
  const points = values.map((v, i) => `${(i / Math.max(1, values.length - 1)) * w},${h - ((v - min) / range) * h}`).join(' ')
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className={cn('h-12 w-full', colorClass)} preserveAspectRatio="none" aria-hidden="true">
      <polyline fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" points={points} />
    </svg>
  )
}

export default function SupervisorAnalytics() {
  const { user, logout } = useAuth()
  const { isDark, toggle: toggleTheme } = useTheme()
  const navigate = useNavigate()
  const isOnline = useOnlineStatus()
  const [loading, setLoading] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    await new Promise(r => setTimeout(r, 400))
    setLoading(false)
  }, [])

  useEffect(() => { void load() }, [load])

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

      <PageContainer hasBottomNav className="space-y-5 animate-content-reveal">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h1 className="text-xl font-bold tracking-tight">Advanced Analytics</h1>
            <p className="text-sm text-muted-foreground mt-0.5">
              Mock charts and predictive insights for demo
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => window.open(`${BACKEND_BASE_URL || 'http://localhost:8000'}/logs/export`, '_blank')}
              className="gap-1.5 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Export CSV
            </Button>
            <Button variant="outline" size="sm" onClick={load} aria-label="Refresh" className="gap-1.5 cursor-pointer">
              <RefreshCw className={cn('h-3.5 w-3.5', loading && 'animate-spin')} aria-hidden="true" />
              Refresh
            </Button>
          </div>
        </div>

        {/* AI Summary */}
        <Card className="border-sky-200 dark:border-sky-800 bg-gradient-to-br from-sky-50 to-white dark:from-sky-950/30 dark:to-background">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-sky-600" aria-hidden="true" />
              AI Summary
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            <p className="text-sm text-muted-foreground italic">&quot;{MOCK_AI_SUMMARY}&quot;</p>
          </CardContent>
        </Card>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Resolution Trend */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-semibold uppercase tracking-wide flex items-center gap-2">
                <BarChart3 className="h-4 w-4" aria-hidden="true" />
                Resolution Trend (7d)
              </CardTitle>
            </CardHeader>
            <CardContent>
              <Sparkline values={MOCK_RESOLUTION_TREND} colorClass="text-emerald-600 dark:text-emerald-400" />
              <div className="flex justify-between mt-2 text-xs text-muted-foreground">
                {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(d => <span key={d}>{d}</span>)}
              </div>
            </CardContent>
          </Card>

          {/* Escalation by Location */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-semibold uppercase tracking-wide flex items-center gap-2">
                <MapPin className="h-4 w-4" aria-hidden="true" />
                Escalation by Location
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-2">
                {MOCK_ESCALATION_BY_LOCATION.map(({ name, count }) => (
                  <li key={name} className="flex items-center justify-between text-sm">
                    <span>{name}</span>
                    <span className="font-semibold tabular-nums">{count}</span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        </div>

        {/* Risk Distribution */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-semibold uppercase tracking-wide">Risk Distribution</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex gap-4 flex-wrap">
              {MOCK_RISK_DISTRIBUTION.map(({ label, count }) => (
                <div key={label} className="flex items-center gap-2">
                  <div
                    className={cn(
                      'w-4 h-4 rounded',
                      label === 'LOW' && 'bg-emerald-500',
                      label === 'MEDIUM' && 'bg-amber-500',
                      label === 'HIGH' && 'bg-destructive'
                    )}
                  />
                  <span className="text-sm text-muted-foreground">{label}: {count}%</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Predictive Alerts */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-semibold uppercase tracking-wide flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-600" aria-hidden="true" />
              AI-Predicted Maintenance
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-3">
              {MOCK_PREDICTIVE_ALERTS_LIST.map(({ equipment, message }) => (
                <li key={equipment} className="flex items-start gap-2 text-sm">
                  <span className="font-mono text-xs font-semibold text-muted-foreground shrink-0">{equipment}</span>
                  <span className="text-muted-foreground">— {message}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>

        {/* Fleet Panel */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-semibold uppercase tracking-wide flex items-center gap-2">
              <Cpu className="h-4 w-4" aria-hidden="true" />
              Fleet / Telematics Panel
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">Active Alarms by Location</p>
              <ul className="space-y-1">
                {MOCK_FLEET_ALARMS_BY_LOCATION.map(({ location, count }) => (
                  <li key={location} className="flex items-center justify-between text-sm">
                    <span>{location}</span>
                    <span className="font-semibold tabular-nums text-amber-600">{count}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">Equipment Health</p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {MOCK_EQUIPMENT_HEALTH.map(({ id, health, status }) => (
                  <div key={id} className="rounded-md border p-2 flex items-center justify-between">
                    <span className="text-xs font-mono">{id}</span>
                    <span className={cn(
                      'w-2.5 h-2.5 rounded-full',
                      status === 'green' && 'bg-emerald-500',
                      status === 'amber' && 'bg-amber-500',
                      status === 'red' && 'bg-destructive'
                    )} aria-label={`${health}% health`} />
                  </div>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Parts Availability */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-semibold uppercase tracking-wide flex items-center gap-2">
              <Package className="h-4 w-4" aria-hidden="true" />
              Parts Availability
            </CardTitle>
          </CardHeader>
          <CardContent>
            {(() => {
              const entries = Object.entries(MOCK_INVENTORY).slice(0, 8)
              const lowCount = entries.filter(([, v]) => v.status === 'low_stock').length
              const outCount = entries.filter(([, v]) => v.status === 'out_of_stock').length
              return (
                <>
                  {(lowCount > 0 || outCount > 0) && (
                    <p className="text-xs text-muted-foreground mb-3">
                      {lowCount > 0 && `${lowCount} parts low stock`}
                      {lowCount > 0 && outCount > 0 && ' · '}
                      {outCount > 0 && `${outCount} parts out of stock`}
                    </p>
                  )}
                  <div className="space-y-2">
                    {entries.map(([partNum, inv]) => (
                      <div key={partNum} className="flex items-center justify-between text-sm py-1.5 border-b border-border last:border-0">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-muted-foreground font-mono text-xs shrink-0">#{partNum}</span>
                          <span className="truncate">{MOCK_INVENTORY_PART_NAMES[partNum] ?? partNum}</span>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className={cn(
                            'text-xs font-medium',
                            inv.status === 'in_stock' && 'text-emerald-600 dark:text-emerald-400',
                            inv.status === 'low_stock' && 'text-amber-600 dark:text-amber-400',
                            inv.status === 'out_of_stock' && 'text-muted-foreground'
                          )}>
                            {inv.status === 'in_stock' ? 'In Stock' : inv.status === 'low_stock' ? 'Low' : 'Order'}
                          </span>
                          <span className="text-xs tabular-nums text-muted-foreground">{inv.qty} on hand</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )
            })()}
          </CardContent>
        </Card>
      </PageContainer>

      <BottomNav items={SUPERVISOR_NAV} />
    </AppShell>
  )
}
