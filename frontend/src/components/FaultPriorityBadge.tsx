/**
 * Cummins-style fault priority badge.
 * Maps risk_level to: high → Stop Now, medium → Service Soon, low → Info
 */
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import type { RiskLevel } from '../types'

const PRIORITY_CONFIG: Record<string, { label: string; className: string }> = {
  high: {
    label: 'Stop Now',
    className: 'border-destructive bg-destructive/15 text-destructive font-bold',
  },
  medium: {
    label: 'Service Soon',
    className: 'border-amber-500 bg-amber-50 text-amber-800 dark:border-amber-600 dark:bg-amber-950 dark:text-amber-300',
  },
  low: {
    label: 'Info',
    className: 'border-sky-400 bg-sky-50 text-sky-700 dark:border-sky-600 dark:bg-sky-950 dark:text-sky-300',
  },
  unknown: {
    label: 'Info',
    className: 'border-border bg-muted text-muted-foreground',
  },
}

interface Props {
  riskLevel: RiskLevel | string
  size?: 'sm' | 'md'
  className?: string
}

export function FaultPriorityBadge({ riskLevel, size = 'md', className }: Props) {
  const cfg = PRIORITY_CONFIG[riskLevel as RiskLevel] ?? PRIORITY_CONFIG.unknown
  const sizeClass = size === 'sm' ? 'text-[10px] px-2 py-0.5' : 'text-xs px-2.5 py-0.5'

  return (
    <Badge
      variant="outline"
      className={cn('inline-flex font-semibold tracking-wide', sizeClass, cfg.className, className)}
    >
      {cfg.label}
    </Badge>
  )
}
