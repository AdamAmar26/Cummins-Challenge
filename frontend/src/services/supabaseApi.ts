/**
 * Supabase-backed data layer.
 *
 * When VITE_SUPABASE_URL is configured, reads go directly to Supabase
 * (with RLS enforced). AI workflow writes still go to the FastAPI backend
 * on Render via the existing api.ts layer.
 *
 * Falls back to the legacy axios API when Supabase is not configured.
 */

import { supabase } from '../lib/supabase'
import type {
  ServiceTicket,
  PendingApprovalView,
  KPIs,
  DecisionLog,
} from '../types'

const SUPABASE_CONFIGURED = Boolean(
  import.meta.env.VITE_SUPABASE_URL &&
  !import.meta.env.VITE_SUPABASE_URL?.includes('placeholder')
)

// ─── Tickets ──────────────────────────────────────────────────────────────────

export async function supabaseFetchTickets(params?: {
  status?: string
  priority?: string
  limit?: number
}): Promise<ServiceTicket[]> {
  if (!SUPABASE_CONFIGURED) throw new Error('Supabase not configured')

  let query = supabase
    .from('service_tickets')
    .select('*')
    .order('created_at', { ascending: false })

  if (params?.status) query = query.eq('status', params.status)
  if (params?.priority) query = query.eq('priority', params.priority)
  if (params?.limit) query = query.limit(params.limit)

  const { data, error } = await query
  if (error) throw error
  return (data ?? []) as ServiceTicket[]
}

export async function supabaseFetchTicket(ticketId: string): Promise<ServiceTicket | null> {
  if (!SUPABASE_CONFIGURED) throw new Error('Supabase not configured')
  const { data, error } = await supabase
    .from('service_tickets')
    .select('*')
    .eq('ticket_id', ticketId)
    .single()
  if (error) throw error
  return data as ServiceTicket
}

export async function supabaseCreateTicket(payload: Partial<ServiceTicket> & { ticket_id: string; issue_text: string }): Promise<ServiceTicket> {
  if (!SUPABASE_CONFIGURED) throw new Error('Supabase not configured')

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Not authenticated')

  const { data, error } = await supabase
    .from('service_tickets')
    .insert({ ...payload, created_by: user.id })
    .select()
    .single()
  if (error) throw error
  return data as ServiceTicket
}

export async function supabasePatchTicket(ticketId: string, updates: Partial<ServiceTicket>): Promise<ServiceTicket> {
  if (!SUPABASE_CONFIGURED) throw new Error('Supabase not configured')
  const { data, error } = await supabase
    .from('service_tickets')
    .update({ ...updates, updated_at: new Date().toISOString() })
    .eq('ticket_id', ticketId)
    .select()
    .single()
  if (error) throw error
  return data as ServiceTicket
}

// ─── Decision Logs ────────────────────────────────────────────────────────────

export async function supabaseFetchLogs(params?: {
  agent_name?: string
  ticket_id?: string
  status?: string
  limit?: number
  offset?: number
}): Promise<{ logs: DecisionLog[]; total: number }> {
  if (!SUPABASE_CONFIGURED) throw new Error('Supabase not configured')

  let query = supabase
    .from('decision_logs')
    .select('*', { count: 'exact' })
    .order('created_at', { ascending: false })

  if (params?.agent_name) query = query.eq('agent_name', params.agent_name)
  if (params?.ticket_id) query = query.ilike('ticket_id', `%${params.ticket_id}%`)
  if (params?.status) query = query.eq('status', params.status)
  if (params?.limit) query = query.limit(params.limit)
  if (params?.offset) query = query.range(params.offset, (params.offset ?? 0) + (params.limit ?? 50) - 1)

  const { data, count, error } = await query
  if (error) throw error
  return { logs: (data ?? []) as DecisionLog[], total: count ?? 0 }
}

export async function supabaseFetchPendingApprovals(): Promise<PendingApprovalView[]> {
  if (!SUPABASE_CONFIGURED) throw new Error('Supabase not configured')

  const { data: logs, error } = await supabase
    .from('decision_logs')
    .select(`
      *,
      service_tickets(issue_text, priority, assigned_tech)
    `)
    .eq('status', 'pending_approval')
    .order('created_at', { ascending: true })

  if (error) throw error

  return (logs ?? []).map((row: Record<string, unknown>) => {
    const ticketRow = row.service_tickets as Record<string, unknown> | null
    let triage = null, escalation = null, evidence = null, knowledge = null
    try {
      const output = JSON.parse(String(row.output_json ?? '{}')) as Record<string, unknown>
      triage = (output.triage ?? null) as PendingApprovalView['triage']
      escalation = (output.escalation ?? null) as PendingApprovalView['escalation']
      evidence = (output.evidence ?? null) as PendingApprovalView['evidence']
      knowledge = (output.knowledge ?? null) as PendingApprovalView['knowledge']
    } catch {}

    const decisionLog: DecisionLog = {
      id: Number(row.id),
      timestamp: String(row.created_at ?? ''),
      workflow_id: String(row.workflow_id ?? ''),
      ticket_id: String(row.ticket_id),
      agent_name: String(row.agent_name ?? ''),
      input_json: String(row.input_json ?? '{}'),
      output_json: String(row.output_json ?? '{}'),
      confidence: Number(row.confidence_score ?? 0),
      escalation_required: Boolean(escalation?.escalation_required),
      status: String(row.status ?? ''),
    }

    const ticket = ticketRow ? {
      ticket_id: String(row.ticket_id),
      workflow_id: String(row.workflow_id ?? ''),
      status: 'PENDING_APPROVAL' as const,
      priority: (ticketRow.priority ?? 'medium') as ServiceTicket['priority'],
      issue_text: String(ticketRow.issue_text ?? ''),
      assigned_tech: ticketRow.assigned_tech ? String(ticketRow.assigned_tech) : null,
      evidence_json: '{}',
      offline_created: false,
      created_at: String(row.created_at ?? ''),
    } as ServiceTicket : null

    return {
      log: decisionLog,
      ticket,
      triage,
      escalation,
      evidence,
      knowledge,
    } as PendingApprovalView
  })
}

// ─── KPIs ─────────────────────────────────────────────────────────────────────

export async function supabaseFetchKPIs(): Promise<KPIs> {
  if (!SUPABASE_CONFIGURED) throw new Error('Supabase not configured')

  const [ticketsResult, logsResult] = await Promise.all([
    supabase.from('service_tickets').select('status, priority, created_at, updated_at', { count: 'exact' }),
    supabase.from('decision_logs').select('confidence_score, status').eq('agent_name', 'TriageAgent'),
  ])

  const tickets = ticketsResult.data ?? []
  const logs = logsResult.data ?? []

  const total = tickets.length
  const resolved = tickets.filter((t: Record<string, unknown>) => t.status === 'RESOLVED').length
  const pending = tickets.filter((t: Record<string, unknown>) => t.status === 'PENDING_APPROVAL').length
  const scores = logs.map((l: Record<string, unknown>) => Number(l.confidence_score)).filter(Boolean)
  const avgConfidence = scores.length > 0 ? scores.reduce((a, b) => a + b, 0) / scores.length : 0
  const ftfrRate = total > 0 ? resolved / total : 0

  // MTTR: avg hours from created_at to updated_at for RESOLVED tickets
  const resolvedWithUpdated = tickets.filter(
    (t: Record<string, unknown>) => t.status === 'RESOLVED' && t.updated_at
  ) as Array<{ created_at: string; updated_at: string }>
  let avgResolutionHours: number | undefined
  if (resolvedWithUpdated.length > 0) {
    const totalMs = resolvedWithUpdated.reduce(
      (sum, t) => sum + (new Date(t.updated_at).getTime() - new Date(t.created_at).getTime()),
      0
    )
    avgResolutionHours = Math.round((totalMs / resolvedWithUpdated.length) / (1000 * 60 * 60) * 10) / 10
  }

  return {
    total_tickets: total,
    resolved_tickets: resolved,
    pending_approvals: pending,
    total_decision_logs: logs.length,
    escalation_rate_pct: total > 0 ? Math.round((pending / total) * 100) : 0,
    avg_confidence_pct: Math.round(avgConfidence * 100),
    ftfr_estimate_pct: Math.round(ftfrRate * 100),
    avg_resolution_hours: avgResolutionHours,
  } as KPIs
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

export { SUPABASE_CONFIGURED }
