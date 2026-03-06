/**
 * Unified data access layer.
 *
 * Read operations: Supabase (when configured) → FastAPI fallback.
 * Write/AI workflow operations: always FastAPI on Render via api.ts
 *   (Supabase RLS handles writes for ticket status patches).
 */

import {
  supabaseFetchTickets,
  supabaseFetchTicket,
  supabaseCreateTicket,
  supabasePatchTicket,
  supabaseFetchLogs,
  supabaseFetchPendingApprovals,
  supabaseFetchKPIs,
  SUPABASE_CONFIGURED,
} from './supabaseApi'

import {
  fetchTickets as apiFetchTickets,
  fetchTicketDetail as apiFetchTicketDetail,
  createTicket as apiCreateTicket,
  patchTicket as apiPatchTicket,
  fetchLogs as apiFetchLogs,
  fetchPendingApprovals as apiFetchPendingApprovals,
  fetchKPIs as apiFetchKPIs,
  // AI workflow writes — always Render/FastAPI:
  runWorkflow,
  startWorkflow,
  submitApproval,
  fetchWorkflowLatest,
  fetchTicketWorkflowTimeline,
  fetchWorkflowEvents,
  fetchWorkflowStatus,
  fetchAnalyticsOverview,
  fetchEscalationHotspots,
  fetchAgentPerformance,
  fetchApprovalSla,
  fetchTechLeaderboard,
  fetchHealth,
} from './api'

import type {
  ServiceTicket,
  TicketDetail,
  PendingApprovalView,
  KPIs,
} from '../types'

// ─── Tickets ──────────────────────────────────────────────────────────────────

export async function fetchTickets(params?: {
  status?: string
  priority?: string
  limit?: number
}): Promise<ServiceTicket[]> {
  if (SUPABASE_CONFIGURED) {
    try { return await supabaseFetchTickets(params) } catch (e) {
      console.warn('[dataService] Supabase tickets fallback to API:', e)
    }
  }
  return apiFetchTickets(params)
}

export async function fetchTicketDetail(ticketId: string): Promise<TicketDetail> {
  if (SUPABASE_CONFIGURED) {
    try {
      const ticket = await supabaseFetchTicket(ticketId)
      if (ticket) {
        // Fetch associated logs from Supabase; approvals returned empty (use FastAPI for joins)
        const { logs } = await supabaseFetchLogs({ ticket_id: ticketId, limit: 100 })
        return { ticket, decision_logs: logs, approvals: [] }
      }
    } catch (e) {
      console.warn('[dataService] Supabase ticket detail fallback to API:', e)
    }
  }
  return apiFetchTicketDetail(ticketId)
}

export async function createTicket(payload: {
  ticket_id?: string
  workflow_id?: string
  issue_text: string
  evidence?: Record<string, unknown>
  location_context?: string
  priority?: string
  assigned_tech?: string
  offline_created?: boolean
}): Promise<ServiceTicket> {
  if (SUPABASE_CONFIGURED) {
    try {
      const ticketId = payload.ticket_id ?? `TKT-${Date.now()}`
      return await supabaseCreateTicket({
        ticket_id: ticketId,
        workflow_id: payload.workflow_id ?? '',
        issue_text: payload.issue_text,
        location_context: payload.location_context,
        priority: (payload.priority ?? 'medium') as ServiceTicket['priority'],
        assigned_tech: payload.assigned_tech,
        offline_created: payload.offline_created ?? false,
        evidence_json: JSON.stringify(payload.evidence ?? {}),
        status: 'DRAFT',
      })
    } catch (e) {
      console.warn('[dataService] Supabase createTicket fallback to API:', e)
    }
  }
  return apiCreateTicket(payload)
}

export async function patchTicket(
  ticketId: string,
  update: { status?: string; evidence?: Record<string, unknown>; priority?: string },
): Promise<ServiceTicket> {
  if (SUPABASE_CONFIGURED) {
    try {
      return await supabasePatchTicket(ticketId, {
        ...(update.status ? { status: update.status as ServiceTicket['status'] } : {}),
        ...(update.priority ? { priority: update.priority as ServiceTicket['priority'] } : {}),
        ...(update.evidence ? { evidence_json: JSON.stringify(update.evidence) } : {}),
      })
    } catch (e) {
      console.warn('[dataService] Supabase patchTicket fallback to API:', e)
    }
  }
  return apiPatchTicket(ticketId, update)
}

// ─── Approval Queue ───────────────────────────────────────────────────────────

export async function fetchPendingApprovals(): Promise<PendingApprovalView[]> {
  if (SUPABASE_CONFIGURED) {
    try { return await supabaseFetchPendingApprovals() } catch (e) {
      console.warn('[dataService] Supabase pending approvals fallback to API:', e)
    }
  }
  return apiFetchPendingApprovals()
}

// ─── Logs / Audit ─────────────────────────────────────────────────────────────

export async function fetchLogs(params?: {
  agent_name?: string
  ticket_id?: string
  status?: string
  limit?: number
  offset?: number
}): Promise<{ total: number; logs: import('../types').DecisionLog[] }> {
  if (SUPABASE_CONFIGURED) {
    try { return await supabaseFetchLogs(params) } catch (e) {
      console.warn('[dataService] Supabase logs fallback to API:', e)
    }
  }
  return apiFetchLogs(params)
}

// ─── KPIs ─────────────────────────────────────────────────────────────────────

export async function fetchKPIs(): Promise<KPIs> {
  if (SUPABASE_CONFIGURED) {
    try { return await supabaseFetchKPIs() } catch (e) {
      console.warn('[dataService] Supabase KPIs fallback to API:', e)
    }
  }
  return apiFetchKPIs()
}

// ─── AI Workflow (always FastAPI / Render) ────────────────────────────────────

export {
  runWorkflow,
  startWorkflow,
  submitApproval,
  fetchWorkflowLatest,
  fetchTicketWorkflowTimeline,
  fetchWorkflowEvents,
  fetchWorkflowStatus,
  fetchAnalyticsOverview,
  fetchEscalationHotspots,
  fetchAgentPerformance,
  fetchApprovalSla,
  fetchTechLeaderboard,
  fetchHealth,
}
