/**
 * Supabase Realtime client — drop-in replacement for wsClient.
 *
 * Subscribes to:
 *  - workflow_events    → broadcasts WsWorkflowEventMsg
 *  - decision_logs      → new pending_approval rows → WsEscalationMsg
 *  - approval_records   → new rows → WsApprovalMsg
 *
 * Exposes the same acquire/release/onMessage/onConnectionChange API
 * as the legacy WsClient so useWebSocket.ts needs zero changes.
 */

import { supabase } from '../lib/supabase'
import type {
  WsMessage,
  WsEscalationMsg,
  WsApprovalMsg,
  WsWorkflowEventMsg,
  WorkflowEventView,
  UserRole,
  RiskLevel,
  ApprovalAction,
} from '../types'
import type { RealtimeChannel } from '@supabase/supabase-js'

type MessageHandler = (msg: WsMessage) => void
type ConnectionHandler = (connected: boolean) => void

class RealtimeClient {
  private channels: RealtimeChannel[] = []
  private handlers: MessageHandler[] = []
  private connectionHandlers: ConnectionHandler[] = []
  private connected = false
  private refCount = 0
  private role: UserRole = 'tech'

  // ─── Public ref-counting API (mirrors WsClient) ────────────────────────────

  acquire(role: UserRole) {
    this.role = role
    this.refCount++
    if (this.refCount === 1) this._subscribe()
  }

  release() {
    this.refCount = Math.max(0, this.refCount - 1)
    if (this.refCount === 0) this._unsubscribe()
  }

  disconnect() {
    this.refCount = 0
    this._unsubscribe()
  }

  onMessage(handler: MessageHandler) {
    this.handlers.push(handler)
    return () => { this.handlers = this.handlers.filter((h) => h !== handler) }
  }

  onConnectionChange(handler: ConnectionHandler) {
    this.connectionHandlers.push(handler)
    handler(this.connected)
    return () => { this.connectionHandlers = this.connectionHandlers.filter((h) => h !== handler) }
  }

  isConnected() { return this.connected }

  // ─── Internals ─────────────────────────────────────────────────────────────

  private _setConnected(next: boolean) {
    if (this.connected === next) return
    this.connected = next
    this.connectionHandlers.forEach((h) => h(next))
  }

  private _emit(msg: WsMessage) {
    this.handlers.forEach((h) => h(msg))
  }

  private _subscribe() {
    // Channel 1: workflow_events — all roles
    const eventsChannel = supabase
      .channel('workflow_events_changes')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'workflow_events' },
        (payload) => {
          const row = payload.new as Record<string, unknown>
          const msg: WsWorkflowEventMsg = {
            type: 'WORKFLOW_EVENT',
            event: {
              event_id: Number(row.id),
              workflow_id: String(row.workflow_id ?? ''),
              ticket_id: String(row.ticket_id ?? ''),
              event_type: String(row.event_type ?? ''),
              agent_name: row.agent_name ? String(row.agent_name) : null,
              stage: String(row.stage ?? ''),
              timestamp: String(row.created_at ?? new Date().toISOString()),
              started_at: null,
              ended_at: null,
              duration_ms: null,
              confidence: row.confidence ? Number(row.confidence) : null,
              risk_level: (row.risk_level as RiskLevel) ?? null,
              reason_codes: (row.reason_codes as string[]) ?? [],
              payload: (row.payload as Record<string, unknown>) ?? {},
            } as WorkflowEventView,
            source_mode: (row.source_mode as 'llm' | 'fallback') ?? 'llm',
            workflow_state: (row.workflow_state as 'running' | 'completed' | 'failed') ?? 'running',
          }
          this._emit(msg)
        },
      )
      .subscribe((status) => {
        this._setConnected(status === 'SUBSCRIBED')
      })

    // Channel 2: decision_logs → escalation alerts (supervisor-only)
    const logsChannel = supabase
      .channel('decision_logs_escalation')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'decision_logs',
          filter: 'status=eq.pending_approval',
        },
        (payload) => {
          const row = payload.new as Record<string, unknown>
          let output: Record<string, unknown> = {}
          try { output = JSON.parse(String(row.output_json ?? '{}')) } catch {}
          const triage = output.triage as Record<string, unknown> | undefined
          const escalation = output.escalation as Record<string, unknown> | undefined
          const msg: WsEscalationMsg = {
            type: 'ESCALATION_REQUIRED',
            ticket_id: String(row.ticket_id ?? ''),
            workflow_id: String(row.workflow_id ?? ''),
            log_id: Number(row.id),
            risk_level: (triage?.risk_level as RiskLevel) ?? 'unknown',
            confidence: Number(triage?.confidence ?? row.confidence_score ?? 0),
            reason_codes: (escalation?.reason_codes as string[]) ?? [],
            issue_text: String(row.issue_text ?? ''),
            timestamp: String(row.created_at ?? new Date().toISOString()),
          }
          this._emit(msg)
        },
      )
      .subscribe()

    // Channel 3: approval_records → approval update alerts
    const approvalsChannel = supabase
      .channel('approval_records_changes')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'approval_records' },
        (payload) => {
          const row = payload.new as Record<string, unknown>
          const msg: WsApprovalMsg = {
            type: 'APPROVAL_UPDATE',
            ticket_id: String(row.ticket_id ?? ''),
            action: String(row.action ?? '') as ApprovalAction,
            supervisor: String(row.supervisor_name ?? row.supervisor_id ?? ''),
            notes: row.notes ? String(row.notes) : undefined,
            timestamp: String(row.created_at ?? new Date().toISOString()),
          }
          this._emit(msg)
        },
      )
      .subscribe()

    this.channels = [eventsChannel, logsChannel, approvalsChannel]
  }

  private async _unsubscribe() {
    for (const ch of this.channels) {
      await supabase.removeChannel(ch)
    }
    this.channels = []
    this._setConnected(false)
  }
}

export const realtimeClient = new RealtimeClient()
