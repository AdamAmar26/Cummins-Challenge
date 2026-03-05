import { CheckCircle, Clock, Wifi, WifiOff } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import { useSync } from '../hooks/useSync'

export function SyncStatus() {
  const { isOnline, pendingCount, syncing } = useSync()

  return (
    <Badge
      variant="outline"
      className={cn(
        'gap-1.5 text-xs font-medium',
        isOnline
          ? pendingCount > 0
            ? 'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-300'
            : 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
          : 'border-destructive/40 bg-destructive/10 text-destructive'
      )}
      aria-live="polite"
    >
      {isOnline ? (
        <Wifi className="h-3 w-3" aria-hidden="true" />
      ) : (
        <WifiOff className="h-3 w-3" aria-hidden="true" />
      )}
      {syncing ? (
        <span>Syncing…</span>
      ) : pendingCount > 0 ? (
        <span className="flex items-center gap-1">
          <Clock className="h-3 w-3" aria-hidden="true" />
          {pendingCount} pending
        </span>
      ) : (
        <span className="flex items-center gap-1">
          <CheckCircle className="h-3 w-3" aria-hidden="true" />
          {isOnline ? 'Synced' : 'Offline'}
        </span>
      )}
    </Badge>
  )
}
