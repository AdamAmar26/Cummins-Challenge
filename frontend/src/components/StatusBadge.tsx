import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import type { TicketStatus } from '../types'

const CONFIG: Record<string, { label: string; dotClass: string; badgeClass: string }> = {
  DRAFT: {
    label: 'Draft',
    dotClass: 'bg-muted-foreground',
    badgeClass: 'border-border bg-muted text-muted-foreground',
  },
  COLLECTING_EVIDENCE: {
    label: 'Collecting Evidence',
    dotClass: 'bg-sky-500',
    badgeClass: 'border-sky-300 bg-sky-50 text-sky-800 dark:border-sky-700 dark:bg-sky-950 dark:text-sky-300',
  },
  TRIAGING: {
    label: 'AI Triaging…',
    dotClass: 'bg-violet-500 animate-pulse-dot',
    badgeClass: 'border-violet-300 bg-violet-50 text-violet-800 dark:border-violet-700 dark:bg-violet-950 dark:text-violet-300',
  },
  PENDING_APPROVAL: {
    label: 'Pending Approval',
    dotClass: 'bg-amber-500 animate-pulse-dot',
    badgeClass: 'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-300 font-semibold',
  },
  APPROVED: {
    label: 'Approved',
    dotClass: 'bg-emerald-500',
    badgeClass: 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-700 dark:bg-emerald-950 dark:text-emerald-300',
  },
  IN_PROGRESS: {
    label: 'In Progress',
    dotClass: 'bg-cyan-500 animate-pulse-dot',
    badgeClass: 'border-cyan-300 bg-cyan-50 text-cyan-800 dark:border-cyan-700 dark:bg-cyan-950 dark:text-cyan-300',
  },
  RESOLVED: {
    label: 'Resolved',
    dotClass: 'bg-muted-foreground/40',
    badgeClass: 'border-border bg-muted text-muted-foreground',
  },
}

interface Props {
  status: TicketStatus | string
  className?: string
}

export function StatusBadge({ status, className }: Props) {
  const cfg = CONFIG[status] ?? { label: status, dotClass: 'bg-muted-foreground', badgeClass: 'border-border bg-muted text-muted-foreground' }
  return (
    <Badge
      variant="outline"
      className={cn('inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-wide', cfg.badgeClass, className)}
    >
      <span className={cn('h-1.5 w-1.5 rounded-full flex-shrink-0', cfg.dotClass)} aria-hidden="true" />
      {cfg.label}
    </Badge>
  )
}
