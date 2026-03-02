import { useState, useEffect, useCallback } from 'react'
import { useOnlineStatus } from './useOnlineStatus'
import { flushQueue, queueLength } from '../services/syncQueue'

export function useSync() {
  const isOnline = useOnlineStatus()
  const [pendingCount, setPendingCount] = useState(0)
  const [syncing, setSyncing] = useState(false)
  const [lastSyncResult, setLastSyncResult] = useState<{
    processed: number
    conflicts: number
  } | null>(null)

  const refreshCount = useCallback(async () => {
    const count = await queueLength()
    setPendingCount(count)
  }, [])

  const sync = useCallback(async () => {
    if (!isOnline || syncing) return
    setSyncing(true)
    try {
      const result = await flushQueue()
      setLastSyncResult(result)
      await refreshCount()
    } finally {
      setSyncing(false)
    }
  }, [isOnline, syncing, refreshCount])

  // Auto-sync when coming back online
  useEffect(() => {
    if (isOnline) {
      sync()
    }
  }, [isOnline]) // eslint-disable-line react-hooks/exhaustive-deps

  // Poll queue length every 5s
  useEffect(() => {
    refreshCount()
    const interval = setInterval(refreshCount, 5_000)
    return () => clearInterval(interval)
  }, [refreshCount])

  return { isOnline, pendingCount, syncing, lastSyncResult, sync }
}
