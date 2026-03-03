// ---- Shared domain types ----

export type RiskLevel = 'low' | 'medium' | 'high' | 'unknown'
export type TicketStatus =
  | 'DRAFT'
  | 'COLLECTING_EVIDENCE'
  | 'TRIAGING'
  | 'PENDING_APPROVAL'
  | 'APPROVED'
  | 'IN_PROGRESS'
  | 'RESOLVED'
export type ApprovalAction = 'approved' | 'denied' | 'info_requested'
export type UserRole = 'tech' | 'supervisor'

export interface EvidenceOutput {
  missing_evidence: string[]
  steps: string[]
  stop_and_escalate_if: string[]
}

export interface TriageOutput {
  suspected_root_causes: string[]
  risk_level: RiskLevel
  recommended_next_steps: string[]
  confidence: number  // 0.0 – 1.0
  safety_notes: string[]
}

export interface EscalationOutput {
  escalation_required: boolean
  reason_codes: string[]
  required_role: string
  approval_required_for_actions: string[]
}

export interface RetrievedFaultCode {
  code: string
  description: string
  severity: string
  system: string
  implied_risk: string
  spn?: string | null
  fmi?: string | null
  source_ref?: string | null
}

export interface KnowledgeAgentOutput {
  matched_codes: RetrievedFaultCode[]
  unmatched_codes: string[]
  highest_implied_risk: string
  context_block: string
  knowledge_base_size: number
}

export interface WorkflowResult {
  knowledge?: KnowledgeAgentOutput | null
  evidence: EvidenceOutput | null
  triage: TriageOutput | null
  escalation: EscalationOutput
  status: string
  next_action: string
}

export interface ServiceTicket {
  id?: number
  ticket_id: string
  workflow_id: string
  status: TicketStatus
  priority: 'low' | 'medium' | 'high'
  issue_text: string
  location_context?: string | null
  assigned_tech?: string | null
  assigned_supervisor?: string | null
  evidence_json: string   // JSON string
  offline_created: boolean
  created_at: string
  updated_at?: string | null
  synced_at?: string | null
}

export interface DecisionLog {
  id: number
  timestamp: string
  workflow_id: string
  ticket_id: string
  agent_name: string
  agent_version?: string
  input_json: string
  output_json: string
  confidence?: number
  escalation_required: boolean
  status: string
  human_approver?: string
  notes?: string
}

export interface ApprovalRecord {
  id: number
  decision_log_id: number
  ticket_id: string
  supervisor_id: string
  supervisor_name: string
  action: ApprovalAction
  notes?: string
  created_at: string
}

export interface TicketDetail {
  ticket: ServiceTicket
  decision_logs: DecisionLog[]
  approvals: ApprovalRecord[]
}

export interface PendingApproval {
  log: DecisionLog
  ticket: ServiceTicket | null
}

export interface SourceLogIds {
  knowledge?: number | null
  evidence?: number | null
  triage?: number | null
  escalation?: number | null
}

export interface WorkflowAgentOutputs {
  knowledge?: KnowledgeAgentOutput | null
  evidence?: EvidenceOutput | null
  triage?: TriageOutput | null
  escalation?: EscalationOutput | null
}

export interface PendingApprovalView extends PendingApproval {
  knowledge?: KnowledgeAgentOutput | null
  evidence?: EvidenceOutput | null
  triage?: TriageOutput | null
  escalation?: EscalationOutput | null
  source_log_ids?: SourceLogIds
}

export interface ApprovalSummary {
  total: number
  latest_action?: ApprovalAction | null
  latest_supervisor?: string | null
  latest_at?: string | null
}

export interface WorkflowLatestView {
  ticket: ServiceTicket
  outputs: WorkflowAgentOutputs
  source_log_ids: SourceLogIds
  last_decision_timestamp?: string | null
  approvals_summary: ApprovalSummary
  approvals: ApprovalRecord[]
}

export interface KPIs {
  total_tickets: number
  resolved_tickets: number
  pending_approvals: number
  total_decision_logs: number
  escalation_rate_pct: number
  avg_confidence_pct: number
  ftfr_estimate_pct: number
}

export interface TimeSeriesPoint {
  bucket_start: string
  value: number
}

export interface ConfidenceBin {
  label: string
  count: number
}

export interface NamedCount {
  name: string
  count: number
}

export interface AgentPerformanceRow {
  agent_name: string
  runs: number
  p50_duration_ms?: number | null
  p95_duration_ms?: number | null
}

export interface WorkflowModeStats {
  source_mode: string
  runs: number
}

export interface AnalyticsOverviewResponse {
  window: string
  bucket: string
  escalations: TimeSeriesPoint[]
  approval_turnaround_minutes: TimeSeriesPoint[]
  confidence_pct: TimeSeriesPoint[]
  resolved_tickets: TimeSeriesPoint[]
  confidence_histogram: ConfidenceBin[]
  risk_distribution: NamedCount[]
  reason_code_frequency: NamedCount[]
  agent_performance: AgentPerformanceRow[]
  workflow_mode_stats: WorkflowModeStats[]
}

export interface EscalationHotspotsResponse {
  window: string
  top_reason_codes: NamedCount[]
  top_locations: NamedCount[]
}

export interface AgentPerformanceResponse {
  window: string
  agents: AgentPerformanceRow[]
}

export interface ApprovalSlaPoint {
  bucket_start: string
  avg_minutes: number
  breaches: number
  approvals: number
}

export interface ApprovalSlaResponse {
  window: string
  bucket: string
  points: ApprovalSlaPoint[]
}

// ---- WebSocket message types ----

export interface WsEscalationMsg {
  type: 'ESCALATION_REQUIRED'
  ticket_id: string
  workflow_id: string
  log_id: number
  risk_level: RiskLevel
  confidence: number
  reason_codes: string[]
  issue_text: string
  location?: string
  timestamp: string
}

export interface WsApprovalMsg {
  type: 'APPROVAL_UPDATE'
  ticket_id: string
  action: ApprovalAction
  supervisor: string
  notes?: string
  timestamp: string
}

export type WsMessage = WsEscalationMsg | WsApprovalMsg | { type: string }

// ---- Offline / Sync types ----

export interface LocalTicket {
  id?: number
  ticket_id: string
  workflow_id: string
  issue_text: string
  evidence: Record<string, unknown>
  location_context?: string
  priority: string
  status: string
  assigned_tech?: string
  offline_created: boolean
  created_at: string
  updated_at?: string
  synced: boolean
}

export interface SyncQueueItem {
  id?: number
  operation: 'create_ticket' | 'update_ticket' | 'add_evidence'
  payload: Record<string, unknown>
  client_timestamp: string
  local_id: string
  retry_count: number
}

export interface User {
  id: string
  name: string
  role: UserRole
}
