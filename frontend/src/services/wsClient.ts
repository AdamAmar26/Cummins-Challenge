/**
 * WebSocket singleton with automatic reconnection and reference-counting.
 *
 * Multiple components can call wsClient.acquire() / wsClient.release().
 * The underlying socket is only truly closed when the ref-count drops to zero.
 * This prevents React StrictMode double-invoke from triggering "WebSocket
 * closed before connection established" errors.
 */

import type { WsMessage, UserRole } from '../types'

type MessageHandler = (msg: WsMessage) => void
type ConnectionHandler = (connected: boolean) => void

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
  private refCount = 0

  // ---------- public ref-counting API ----------

  /** Called by useWebSocket on mount — increments consumers. */
  acquire(role: UserRole) {
    this.role = role
    this.refCount++
    this.shouldReconnect = true
    if (
      this.socket?.readyState !== WebSocket.OPEN &&
      this.socket?.readyState !== WebSocket.CONNECTING
    ) {
      this._connect()
    }
  }

  /** Called by useWebSocket on unmount — decrements consumers. Only closes when last. */
  release() {
    this.refCount = Math.max(0, this.refCount - 1)
    if (this.refCount === 0) {
      this._hardDisconnect()
    }
  }

  /** Force-close regardless of ref count (e.g. logout). */
  disconnect() {
    this.refCount = 0
    this._hardDisconnect()
  }

  // ---------- message / connection subscriptions ----------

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

  // ---------- internals ----------

  private _setConnected(next: boolean) {
    if (this.connected === next) return
    this.connected = next
    this.connectionHandlers.forEach((h) => h(next))
  }

  private _clearPing() {
    if (this.pingInterval !== null) {
      clearInterval(this.pingInterval)
      this.pingInterval = null
    }
  }

  private _clearReconnect() {
    if (this.reconnectTimer !== null) {
      clearTimeout(this.reconnectTimer)
      this.reconnectTimer = null
    }
  }

  private _hardDisconnect() {
    this.shouldReconnect = false
    this._clearPing()
    this._clearReconnect()
    if (this.socket) {
      // Avoid closing a socket that is already CLOSED or CLOSING
      if (
        this.socket.readyState === WebSocket.OPEN ||
        this.socket.readyState === WebSocket.CONNECTING
      ) {
        this.socket.close()
      }
      this.socket = null
    }
    this._setConnected(false)
  }

  private _connect() {
    this._clearPing()
    const url = `${BASE_WS_URL}/ws/${this.clientId}?role=${this.role}`
    const socket = new WebSocket(url)
    this.socket = socket

    socket.onopen = () => {
      // If we were told to disconnect while connecting, close immediately
      if (!this.shouldReconnect) {
        socket.close()
        return
      }
      console.log('[WS] Connected')
      this._setConnected(true)
      this.pingInterval = setInterval(() => {
        if (this.socket?.readyState === WebSocket.OPEN) {
          this.socket.send('ping')
        }
      }, 25_000)
    }

    socket.onmessage = (event) => {
      if (event.data === 'pong') return
      try {
        const msg = JSON.parse(event.data) as WsMessage
        this.handlers.forEach((h) => h(msg))
      } catch {
        // ignore malformed frames
      }
    }

    socket.onclose = () => {
      if (this.socket !== socket) return // stale event from old socket
      console.log('[WS] Disconnected')
      this._setConnected(false)
      this._clearPing()
      if (this.shouldReconnect && this.refCount > 0) {
        this.reconnectTimer = setTimeout(() => this._connect(), 3_000)
      }
    }

    socket.onerror = () => {
      // onerror is always followed by onclose; just let onclose handle reconnect
      socket.close()
    }
  }
}

export const wsClient = new WsClient()
