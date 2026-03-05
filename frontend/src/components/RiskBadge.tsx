import { Badge } from '@/components/ui/badge'
import { ShieldCheck, AlertTriangle, ShieldAlert, HelpCircle } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { RiskLevel } from '../types'

const CONFIG: Record<string, {
  label: string
  icon: React.ComponentType<{ className?: string }>
  className: string
}> = {
  low: {
    label: 'Low Risk',
    icon: ShieldCheck,
    className: 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-700 dark:bg-emerald-950 dark:text-emerald-300',
  },
  medium: {
    label: 'Medium Risk',
    icon: AlertTriangle,
    className: 'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-300',
  },
  high: {
    label: 'High Risk',
    icon: ShieldAlert,
    className: 'border-destructive/40 bg-destructive/10 text-destructive dark:border-destructive/60 dark:bg-destructive/20 font-bold',
  },
  unknown: {
    label: 'Unknown Risk',
    icon: HelpCircle,
    className: 'border-border bg-muted text-muted-foreground',
  },
}

interface Props {
  level: RiskLevel | string
  size?: 'sm' | 'md' | 'lg'
  className?: string
}

export function RiskBadge({ level, size = 'md', className }: Props) {
  const cfg = CONFIG[level as RiskLevel] ?? CONFIG.unknown
  const Icon = cfg.icon
  const sizeClass = size === 'sm' ? 'text-[10px] px-2 py-0.5 gap-1' : size === 'lg' ? 'text-sm px-3 py-1 gap-1.5' : 'text-xs px-2.5 py-0.5 gap-1'

  return (
    <Badge
      variant="outline"
      className={cn('inline-flex items-center font-semibold tracking-wide', sizeClass, cfg.className, className)}
    >
      <Icon className={cn(size === 'sm' ? 'h-2.5 w-2.5' : 'h-3 w-3')} aria-hidden="true" />
      {cfg.label}
    </Badge>
  )
}
