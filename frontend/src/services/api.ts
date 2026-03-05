import axios from 'axios'
import type {
  ServiceTicket,
  TicketDetail,
  WorkflowLatestView,
  WorkflowEventView,
  WorkflowStatusResponse,
  WorkflowTimelineResponse,
  WorkflowResult,
  PendingApprovalView,
  ApprovalAction,
  KPIs,
  AnalyticsOverviewResponse,
  EscalationHotspotsResponse,
  AgentPerformanceResponse,
  ApprovalSlaResponse,
} from '../types'
import { supabase } from '../lib/supabase'

// Backend URL: http://localhost:8000 for local dev, or a tunnel URL for remote.
// Falls back to same-origin (dev proxy) when not set.
const BASE_URL = import.meta.env.VITE_BACKEND_URL ?? import.meta.env.VITE_API_URL ?? ''

export const api = axios.create({
  baseURL: BASE_URL,
  timeout: 30_000,   // 30s — local backend should respond quickly
  headers: { 'Content-Type': 'application/json' },
})

// Attach the Supabase JWT on every request so FastAPI can validate identity.
api.interceptors.request.use(async (config) => {
  try {
    const { data: { session } } = await supabase.auth.getSession()
    if (session?.access_token) {
      config.headers['Authorization'] = `Bearer ${session.access_token}`
    }
  } catch {
    // Supabase not configured — proceed without auth header
  }
  return config
})

// Intercept errors and give clear messages for common failure modes.
api.interceptors.response.use(
  (res) => res,
  (error) => {
    if (!error.response) {
      // Network error / connection refused — backend is not running
      const friendly = new Error(
        'Cannot reach the backend. Make sure START_BACKEND.ps1 is running at http://localhost:8000.'
      )
      ;(friendly as Error & { isBackendOffline: boolean }).isBackendOffline = true
      return Promise.reject(friendly)
    }
    return Promise.reject(error)
  }
)

// ---- Tickets ----

export async function fetchTickets(params?: {
  status?: string
  priority?: string
  limit?: number
}): Promise<ServiceTicket[]> {
  const res = await api.get('/tickets', { params })
  return res.data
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
  const res = await api.post('/tickets', payload)
  return res.data
}

export async function fetchTicketDetail(ticketId: string): Promise<TicketDetail> {
  const res = await api.get(`/tickets/${ticketId}`)
  return res.data
}

export async function patchTicket(
  ticketId: string,
  update: { status?: string; evidence?: Record<string, unknown>; priority?: string },
): Promise<ServiceTicket> {
  const res = await api.patch(`/tickets/${ticketId}`, update)
  return res.data
}

// ---- Workflow ----

export async function runWorkflow(payload: {
  workflow_id: string
  ticket_id: string
  issue_text: string
  evidence: Record<string, unknown>
  location_context?: string
}): Promise<WorkflowResult> {
  const res = await api.post('/workflow/run', payload, { timeout: 180_000 })
  return res.data
}

// ---- Approval ----

export async function fetchPendingApprovals(): Promise<PendingApprovalView[]> {
  const res = await api.get('/approval/pending')
  return res.data
}

export async function submitApproval(
  logId: number,
  payload: {
    supervisor_id: string
    supervisor_name: string
    action: ApprovalAction
    notes?: string
  },
): Promise<{ status: string; action: string; ticket_id: string }> {
  const res = await api.post(`/approval/${logId}`, payload)
  return res.data
}

// ---- Logs ----

export async function fetchLogs(params?: {
  agent_name?: string
  ticket_id?: string
  status?: string
  limit?: number
  offset?: number
}): Promise<{ total: number; logs: import('../types').DecisionLog[] }> {
  const res = await api.get('/logs', { params })
  return res.data
}

// ---- KPIs ----

export async function fetchKPIs(): Promise<KPIs> {
  const res = await api.get('/kpis')
  return res.data
}

export async function fetchWorkflowLatest(ticketId: string): Promise<WorkflowLatestView> {
  const res = await api.get(`/tickets/${ticketId}/workflow/latest`)
  return res.data
}

export async function fetchTicketWorkflowTimeline(ticketId: string): Promise<WorkflowTimelineResponse> {
  const res = await api.get(`/tickets/${ticketId}/workflow/timeline`)
  return res.data
}

export async function fetchWorkflowEvents(
  workflowId: string,
  params?: { after_event_id?: number; limit?: number },
): Promise<WorkflowEventView[]> {
  const res = await api.get(`/workflows/${workflowId}/events`, { params })
  return res.data
}

export async function fetchWorkflowStatus(workflowId: string): Promise<WorkflowStatusResponse> {
  const res = await api.get(`/workflows/${workflowId}/status`)
  return res.data
}

// ---- Analytics ----

export async function fetchAnalyticsOverview(params?: {
  window?: '24h' | '7d' | '30d'
  bucket?: 'hour' | 'day'
}): Promise<AnalyticsOverviewResponse> {
  const res = await api.get('/analytics/overview', { params })
  return res.data
}

export async function fetchEscalationHotspots(params?: {
  window?: '24h' | '7d' | '30d'
}): Promise<EscalationHotspotsResponse> {
  const res = await api.get('/analytics/escalation-hotspots', { params })
  return res.data
}

export async function fetchAgentPerformance(params?: {
  window?: '24h' | '7d' | '30d'
}): Promise<AgentPerformanceResponse> {
  const res = await api.get('/analytics/agent-performance', { params })
  return res.data
}

export async function fetchApprovalSla(params?: {
  window?: '24h' | '7d' | '30d'
  bucket?: 'hour' | 'day'
}): Promise<ApprovalSlaResponse> {
  const res = await api.get('/analytics/approval-sla', { params })
  return res.data
}

// ---- Health ----

export async function fetchHealth(): Promise<{ status: string }> {
  const res = await api.get('/health')
  return res.data
}
