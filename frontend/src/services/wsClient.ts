/**
 * WebSocket client with automatic reconnection.
 * Connects to the FastAPI /ws/{clientId}?role={role} endpoint.
 */

import type { WsMessage, UserRole } from '../types'

type MessageHandler = (msg: WsMessage) => void
type ConnectionHandler = (connected: boolean) => void

// When VITE_API_URL is set (production), convert http→ws.
// In dev, fall back to the same host as the Vite server (proxy handles /ws → backend).
const BASE_WS_URL = import.meta.env.VITE_API_URL
  ? (import.meta.env.VITE_API_URL as string).replace(/^http/, 'ws')
  : `${window.location.protocol === 'https:' ? 'wss' : 'ws'}://${window.location.host}`

class WsClient {
  private socket: WebSocket | null = null
  private handlers: MessageHandler[] = []
  private connectionHandlers: ConnectionHandler[] = []
  private clientId = `client-${Math.random().toString(36).slice(2)}`
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null
  private pingInterval: ReturnType<typeof setInterval> | null = null
  private shouldReconnect = false
  private role: UserRole = 'tech'
  private connected = false

  private _setConnected(next: boolean) {
    if (this.connected === next) return
    this.connected = next
    this.connectionHandlers.forEach((h) => h(next))
  }

  connect(role: UserRole) {
    this.role = role
    this.shouldReconnect = true
    if (this.socket?.readyState === WebSocket.OPEN || this.socket?.readyState === WebSocket.CONNECTING) {
      return
    }
    this._connect()
  }

  private _clearPing() {
    if (this.pingInterval !== null) {
      clearInterval(this.pingInterval)
      this.pingInterval = null
    }
  }

  private _connect() {
    this._clearPing()
    const url = `${BASE_WS_URL}/ws/${this.clientId}?role=${this.role}`
    this.socket = new WebSocket(url)

    this.socket.onopen = () => {
      console.log('[WS] Connected')
      this._setConnected(true)
      // Keep-alive ping every 25s — stored so it can be cleared on disconnect
      this.pingInterval = setInterval(() => {
        if (this.socket?.readyState === WebSocket.OPEN) {
          this.socket.send('ping')
        }
      }, 25_000)
    }

    this.socket.onmessage = (event) => {
      if (event.data === 'pong') return
      try {
        const msg = JSON.parse(event.data) as WsMessage
        this.handlers.forEach((h) => h(msg))
      } catch {
        // ignore malformed frames
      }
    }

    this.socket.onclose = () => {
      console.log('[WS] Disconnected')
      this._setConnected(false)
      this._clearPing()
      if (this.shouldReconnect) {
        this.reconnectTimer = setTimeout(() => this._connect(), 3_000)
      }
    }

    this.socket.onerror = () => {
      this.socket?.close()
    }
  }

  disconnect() {
    this.shouldReconnect = false
    this._clearPing()
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer)
    this.socket?.close()
    this._setConnected(false)
  }

  onMessage(handler: MessageHandler) {
    this.handlers.push(handler)
    return () => {
      this.handlers = this.handlers.filter((h) => h !== handler)
    }
  }

  onConnectionChange(handler: ConnectionHandler) {
    this.connectionHandlers.push(handler)
    handler(this.connected)
    return () => {
      this.connectionHandlers = this.connectionHandlers.filter((h) => h !== handler)
    }
  }

  isConnected() {
    return this.connected
  }
}

export const wsClient = new WsClient()
