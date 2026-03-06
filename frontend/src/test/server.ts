import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'

export const server = setupServer(
  http.get('*/health', () => HttpResponse.json({ status: 'ok' })),
  http.get('*/analytics/tech-leaderboard', () =>
    HttpResponse.json({ submitted: [], resolved: [] }),
  ),
  http.get('*/stats', () =>
    HttpResponse.json({
      fault_code_count: 170,
      synthetic_ticket_count: 424,
      knowledge_docs: 12,
      agents: ['KnowledgeAgent', 'EvidenceAgent', 'TriageAgent', 'EscalationAgent', 'PredictiveAgent', 'CostAgent'],
    }),
  ),
  http.post('*/agent/cost-estimate', () =>
    HttpResponse.json({
      fault_codes_analyzed: [],
      matched_parts: [],
      unmatched_codes: [],
      parts_cost_usd: 0,
      labor_cost_usd: 0,
      total_estimated_cost_usd: 0,
      labor_hours_total: 0,
      labor_rate_per_hour: 125,
      confidence: 'low',
      notes: [],
    }),
  ),
  http.post('*/agent/predictive', () =>
    HttpResponse.json({
      equipment_id: null,
      overall_health: 'good',
      findings: [],
      proactive_recommendations: [],
      estimated_days_to_failure: null,
      data_quality_warning: null,
    }),
  ),
)
