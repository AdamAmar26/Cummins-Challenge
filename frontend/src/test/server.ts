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
      parts: [],
      labor_hours: 0,
      labor_cost: 0,
      parts_cost: 0,
      total_cost: 0,
      confidence: 'low',
      notes: '',
    }),
  ),
  http.post('*/agent/predictive', () =>
    HttpResponse.json({
      health: 'good',
      findings: [],
      recommendations: [],
      days_to_failure_estimate: null,
    }),
  ),
)
