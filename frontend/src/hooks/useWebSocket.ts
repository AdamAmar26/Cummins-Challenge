import { useEffect, useCallback, useRef, useState } from 'react'
import { wsClient } from '../services/wsClient'
import type { WsMessage, UserRole } from '../types'

export function useWebSocket(
  role: UserRole,
  onMessage: (msg: WsMessage) => void,
) {
  const [connected, setConnected] = useState(wsClient.isConnected())
  const onMessageRef = useRef(onMessage)
  onMessageRef.current = onMessage

  const stableHandler = useCallback((msg: WsMessage) => {
    onMessageRef.current(msg)
  }, [])

  useEffect(() => {
    // acquire increments the ref-count and ensures the socket is open
    wsClient.acquire(role)
    const unsub = wsClient.onMessage(stableHandler)
    const unsubConn = wsClient.onConnectionChange(setConnected)

    return () => {
      unsub()
      unsubConn()
      // release decrements the ref-count; only hard-closes when last consumer unmounts
      wsClient.release()
    }
  }, [role, stableHandler])

  return connected
}
