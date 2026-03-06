import { useEffect, useState } from 'react'
import { fetchHealth } from '../services/dataService'

type BackendStatus = 'online' | 'offline'

/**
 * Assume backend is online until proven otherwise. Only set offline after a health
 * check fails (with retries), so we don't show "backend not running" on a brief blip.
 */
const RETRY_ATTEMPTS = 2
const RETRY_DELAY_MS = 1500

export function useBackendStatus(): BackendStatus {
  const [status, setStatus] = useState<BackendStatus>('online')

  useEffect(() => {
    let cancelled = false
    let retryTimeout: ReturnType<typeof setTimeout> | null = null

    const check = async (attempt = 0): Promise<void> => {
      try {
        await fetchHealth()
        if (!cancelled) setStatus('online')
      } catch {
        if (cancelled) return
        if (attempt < RETRY_ATTEMPTS) {
          retryTimeout = setTimeout(() => check(attempt + 1), RETRY_DELAY_MS)
        } else {
          setStatus('offline')
        }
      }
    }

    // Run health check in background; only set offline after failure + retries
    check()

    const interval = setInterval(() => check(0), 30_000)
    return () => {
      cancelled = true
      if (retryTimeout != null) clearTimeout(retryTimeout)
      clearInterval(interval)
    }
  }, [])

  return status
}
