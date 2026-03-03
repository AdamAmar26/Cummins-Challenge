import { CheckCircle, Clock, Wifi, WifiOff } from 'lucide-react'
import { useSync } from '../hooks/useSync'

export function SyncStatus() {
  const { isOnline, pendingCount, syncing } = useSync()

  return (
    <div className="inline-flex items-center gap-2 rounded-full border border-white/30 bg-white/10 px-2.5 py-1 text-white/90 backdrop-blur">
      {isOnline ? (
        <Wifi size={14} className="text-emerald-200" />
      ) : (
        <WifiOff size={14} className="text-rose-200" />
      )}
      {syncing ? (
        <span className="text-xs text-amber-100">Syncing…</span>
      ) : pendingCount > 0 ? (
        <span className="flex items-center gap-1 text-xs text-amber-100">
          <Clock size={12} />
          {pendingCount} pending
        </span>
      ) : (
        <span className="flex items-center gap-1 text-xs text-emerald-100">
          <CheckCircle size={12} />
          {isOnline ? 'Synced' : 'Offline'}
        </span>
      )}
    </div>
  )
}
