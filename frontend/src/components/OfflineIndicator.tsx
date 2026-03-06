import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { WifiOff, RefreshCw, Wifi } from 'lucide-react'
import { useSync } from '../hooks/useSync'
import { cn } from '@/lib/utils'

export function OfflineIndicator() {
  const { isOnline, pendingCount, syncing, sync } = useSync()

  if (isOnline && pendingCount === 0) return null

  const label = isOnline
    ? `Back online — ${pendingCount} action${pendingCount !== 1 ? 's' : ''} queued for sync`
    : `Offline — ${pendingCount} action${pendingCount !== 1 ? 's' : ''} saved locally`

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={label}
      className="fixed left-3 right-3 top-16 z-50"
    >
      <Alert
        className={cn(
          'flex items-center justify-between shadow-lg border',
          isOnline
            ? 'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-200'
            : 'border-destructive/40 bg-destructive/10 text-destructive'
        )}
      >
        <div className="flex items-center gap-2">
          {isOnline ? (
            <Wifi className="h-4 w-4 flex-shrink-0" aria-hidden="true" />
          ) : (
            <WifiOff className="h-4 w-4 flex-shrink-0" aria-hidden="true" />
          )}
          <AlertDescription className="text-sm font-medium">{label}</AlertDescription>
        </div>
        {isOnline && pendingCount > 0 && (
          <Button
            variant="outline"
            size="sm"
            onClick={sync}
            disabled={syncing}
            aria-label={syncing ? 'Syncing in progress' : 'Sync queued actions now'}
            className="ml-3 h-7 gap-1.5 text-xs border-current/20 bg-white/80 hover:bg-white dark:bg-black/20 dark:hover:bg-black/40"
          >
            <RefreshCw className={cn('h-3 w-3', syncing && 'animate-spin')} aria-hidden="true" />
            {syncing ? 'Syncing…' : 'Sync now'}
          </Button>
        )}
      </Alert>
    </div>
  )
}
