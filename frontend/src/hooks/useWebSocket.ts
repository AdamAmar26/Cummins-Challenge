import { useEffect, useCallback, useRef } from 'react'
import { wsClient } from '../services/wsClient'
import type { WsMessage, UserRole } from '../types'

export function useWebSocket(
  role: UserRole,
  onMessage: (msg: WsMessage) => void,
) {
  const onMessageRef = useRef(onMessage)
  onMessageRef.current = onMessage

  const stableHandler = useCallback((msg: WsMessage) => {
    onMessageRef.current(msg)
  }, [])

  useEffect(() => {
    wsClient.connect(role)
    const unsub = wsClient.onMessage(stableHandler)
    return () => {
      unsub()
      wsClient.disconnect()
    }
  }, [role, stableHandler])
}
