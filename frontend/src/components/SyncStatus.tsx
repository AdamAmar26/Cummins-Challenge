import { CheckCircle, Clock, Wifi, WifiOff } from 'lucide-react'
import { useSync } from '../hooks/useSync'

export function SyncStatus() {
  const { isOnline, pendingCount, syncing } = useSync()

  return (
    <div className="flex items-center gap-2">
      {isOnline ? (
        <Wifi size={16} className="text-green-400" />
      ) : (
        <WifiOff size={16} className="text-red-400" />
      )}
      {syncing ? (
        <span className="text-xs text-amber-400">Syncing…</span>
      ) : pendingCount > 0 ? (
        <span className="text-xs text-amber-400 flex items-center gap-1">
          <Clock size={12} />
          {pendingCount} pending
        </span>
      ) : (
        <span className="text-xs text-green-400 flex items-center gap-1">
          <CheckCircle size={12} />
          {isOnline ? 'Synced' : 'Offline'}
        </span>
      )}
    </div>
  )
}
