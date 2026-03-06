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
  TechLeaderboardResponse,
  PredictiveAgentOutput,
  CostEstimationOutput,
} from '../types'
import { supabase } from '../lib/supabase'
import { BACKEND_BASE_URL } from '../lib/backendUrl'

const BASE_URL = BACKEND_BASE_URL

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
      const isTimeout = error.code === 'ECONNABORTED' || /timeout/i.test(String(error.message))
      if (isTimeout) {
        // Request timed out — backend may still be processing; don't say "backend not running"
        const friendly = new Error('Request timed out. The server may still be processing.')
        ;(friendly as Error & { isBackendOffline?: boolean; isTimeout?: boolean }).isTimeout = true
        return Promise.reject(friendly)
      }
      // Network error / connection refused — backend is not running
      const friendly = new Error(
        'Cannot reach the backend. Make sure the backend server is running at http://localhost:8000.'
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
  // Longer timeout when backend may be busy (e.g. still processing previous workflow)
  const res = await api.post('/tickets', payload, { timeout: 60_000 })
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

/** Start the workflow in the background; returns immediately so health and other requests stay responsive. */
export async function startWorkflow(payload: {
  workflow_id: string
  ticket_id: string
  issue_text: string
  evidence: Record<string, unknown>
  location_context?: string
}): Promise<{ workflow_id: string; ticket_id: string; status: string }> {
  const res = await api.post('/workflow/run/start', payload, { timeout: 15_000 })
  return res.data
}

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

export async function fetchTechLeaderboard(): Promise<TechLeaderboardResponse> {
  const res = await api.get('/analytics/tech-leaderboard')
  return res.data
}

// ---- Health ----

export async function fetchHealth(): Promise<{ status: string }> {
  const res = await api.get('/health')
  return res.data
}

// ---- Predictive Maintenance Agent ----

export async function fetchPredictiveInsights(payload: {
  evidence: Record<string, unknown>
  equipment_id?: string | null
  fault_codes?: string[]
}): Promise<PredictiveAgentOutput> {
  const res = await api.post('/agent/predictive', payload, { timeout: 30_000 })
  return res.data
}

// ---- Parts & Cost Estimation Agent ----

export async function fetchCostEstimate(payload: {
  fault_codes: string[]
  suspected_root_causes?: string[]
  risk_level?: string
}): Promise<CostEstimationOutput> {
  const res = await api.post('/agent/cost-estimate', payload, { timeout: 30_000 })
  return res.data
}

// ---- Image Analysis (Vision) ----

export interface ImageAnalysisResult {
  description: string
  detected_codes: string[]
  severity_hint: string
  is_mock: boolean
}

export async function analyzeImage(payload: {
  image_base64: string
  context?: string
}): Promise<ImageAnalysisResult> {
  const res = await api.post('/analyze-image', payload, { timeout: 120_000 })
  return res.data
}

// ---- Knowledge / System Stats ----

export async function fetchSystemStats(): Promise<{
  fault_code_count: number
  synthetic_ticket_count: number
  knowledge_docs: number
  agents: string[]
}> {
  const res = await api.get('/stats')
  return res.data
}
