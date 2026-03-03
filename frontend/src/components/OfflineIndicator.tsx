import { WifiOff, RefreshCw } from 'lucide-react'
import { useSync } from '../hooks/useSync'

export function OfflineIndicator() {
  const { isOnline, pendingCount, syncing, sync } = useSync()

  if (isOnline && pendingCount === 0) return null

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={
        isOnline
          ? `Back online — ${pendingCount} action${pendingCount !== 1 ? 's' : ''} queued for sync`
          : `Offline — ${pendingCount} action${pendingCount !== 1 ? 's' : ''} queued locally`
      }
      className={`fixed top-0 left-0 right-0 z-50 flex items-center justify-between px-4 py-2 text-sm font-medium ${
        isOnline ? 'bg-amber-500 text-white' : 'bg-red-600 text-white'
      }`}
    >
      <div className="flex items-center gap-2">
        <WifiOff size={16} aria-hidden="true" />
        {isOnline
          ? `Back online — ${pendingCount} action${pendingCount !== 1 ? 's' : ''} queued`
          : `Offline — ${pendingCount} action${pendingCount !== 1 ? 's' : ''} queued locally`}
      </div>
      {isOnline && pendingCount > 0 && (
        <button
          onClick={sync}
          disabled={syncing}
          aria-label={syncing ? 'Syncing in progress' : 'Sync queued actions now'}
          className="flex items-center gap-1 rounded bg-white/20 px-2 py-1 text-xs hover:bg-white/30 disabled:opacity-60"
        >
          <RefreshCw size={12} className={syncing ? 'animate-spin' : ''} aria-hidden="true" />
          {syncing ? 'Syncing…' : 'Sync now'}
        </button>
      )}
    </div>
  )
}
