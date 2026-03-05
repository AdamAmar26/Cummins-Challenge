import { Progress } from '@/components/ui/progress'
import { cn } from '@/lib/utils'

interface Props {
  confidence: number
  showLabel?: boolean
  className?: string
}

export function ConfidenceMeter({ confidence, showLabel = true, className }: Props) {
  const pct = Math.round(confidence * 100)
  const colorClass =
    pct >= 80
      ? 'text-emerald-600 dark:text-emerald-400'
      : pct >= 60
      ? 'text-amber-600 dark:text-amber-400'
      : 'text-destructive'

  const indicatorClass =
    pct >= 80
      ? '[&>div]:bg-emerald-600'
      : pct >= 60
      ? '[&>div]:bg-amber-500'
      : '[&>div]:bg-destructive'

  return (
    <div className={cn('w-full space-y-1.5', className)}>
      {showLabel && (
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            AI Confidence
          </span>
          <span className={cn('text-sm font-bold tabular-nums', colorClass)}>
            {pct}%
          </span>
        </div>
      )}
      <Progress
        value={pct}
        className={cn('h-2.5', indicatorClass)}
        role="progressbar"
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={`AI confidence: ${pct}%`}
      />
      {pct < 80 && (
        <p className="text-xs font-medium text-destructive" role="alert">
          Below 80% threshold — supervisor approval required
        </p>
      )}
    </div>
  )
}
