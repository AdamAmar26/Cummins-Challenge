import { useEffect, useCallback, useRef, useState } from 'react'
import { wsClient } from '../services/wsClient'
import { realtimeClient } from '../services/realtimeClient'
import { SUPABASE_CONFIGURED } from '../services/supabaseApi'
import type { WsMessage, UserRole } from '../types'

// Use Supabase Realtime when configured; otherwise fall back to raw WebSocket.
const activeClient = SUPABASE_CONFIGURED ? realtimeClient : wsClient

export function useWebSocket(
  role: UserRole,
  onMessage: (msg: WsMessage) => void,
) {
  const [connected, setConnected] = useState(activeClient.isConnected())
  const onMessageRef = useRef(onMessage)
  onMessageRef.current = onMessage

  const stableHandler = useCallback((msg: WsMessage) => {
    onMessageRef.current(msg)
  }, [])

  useEffect(() => {
    activeClient.acquire(role)
    const unsub = activeClient.onMessage(stableHandler)
    const unsubConn = activeClient.onConnectionChange(setConnected)

    return () => {
      unsub()
      unsubConn()
      activeClient.release()
    }
  }, [role, stableHandler])

  return connected
}
