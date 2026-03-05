import { useEffect, useState } from 'react'
import { fetchHealth } from '../services/dataService'

type BackendStatus = 'checking' | 'online' | 'offline'

export function useBackendStatus(): BackendStatus {
  const [status, setStatus] = useState<BackendStatus>('checking')

  useEffect(() => {
    let cancelled = false

    const check = async () => {
      try {
        await fetchHealth()
        if (!cancelled) setStatus('online')
      } catch {
        if (!cancelled) setStatus('offline')
      }
    }

    check()

    // Re-check every 30 seconds
    const interval = setInterval(check, 30_000)
    return () => {
      cancelled = true
      clearInterval(interval)
    }
  }, [])

  return status
}
