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
    wsClient.connect(role)
    const unsub = wsClient.onMessage(stableHandler)
    const unsubConn = wsClient.onConnectionChange(setConnected)
    return () => {
      unsub()
      unsubConn()
      wsClient.disconnect()
    }
  }, [role, stableHandler])

  return connected
}
