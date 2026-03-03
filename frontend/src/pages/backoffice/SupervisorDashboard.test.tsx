import { screen } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { vi } from 'vitest'

import SupervisorDashboard from './SupervisorDashboard'
import { renderWithProviders } from '../../test/renderWithProviders'
import { server } from '../../test/server'

vi.mock('../../hooks/useWebSocket', () => ({
  useWebSocket: () => undefined,
}))

describe('SupervisorDashboard', () => {
  it('shows risk badge and confidence from enriched pending approval response', async () => {
    server.use(
      http.get('*/kpis', () =>
        HttpResponse.json({
          total_tickets: 5,
          resolved_tickets: 1,
          pending_approvals: 1,
          total_decision_logs: 8,
          escalation_rate_pct: 12.5,
          avg_confidence_pct: 74.5,
          ftfr_estimate_pct: 20.0,
        }),
      ),
      http.get('*/approval/pending', () =>
        HttpResponse.json([
          {
            log: {
              id: 2,
              timestamp: '2026-03-03T00:00:00Z',
              workflow_id: 'wf-2',
              ticket_id: 'ticket-2',
              agent_name: 'EscalationAgent',
              agent_version: 'v1',
              input_json: '{}',
              output_json: '{"reason_codes":["LOW_CONFIDENCE"]}',
              escalation_required: true,
              status: 'pending_approval',
            },
            ticket: {
              id: 2,
              ticket_id: 'ticket-2',
              workflow_id: 'wf-2',
              status: 'PENDING_APPROVAL',
              priority: 'high',
              issue_text: 'Coolant alarm',
              location_context: 'Mine site',
              assigned_tech: 'Tech B',
              assigned_supervisor: null,
              evidence_json: '{}',
              offline_created: false,
              created_at: '2026-03-03T00:00:00Z',
              updated_at: null,
              synced_at: null,
            },
            triage: {
              suspected_root_causes: ['Coolant leak'],
              risk_level: 'high',
              recommended_next_steps: ['Inspect radiator'],
              confidence: 0.77,
              safety_notes: ['Use PPE'],
            },
            evidence: null,
            escalation: {
              escalation_required: true,
              reason_codes: ['LOW_CONFIDENCE'],
              required_role: 'supervisor',
              approval_required_for_actions: [],
            },
            source_log_ids: {
              knowledge: 20,
              evidence: 21,
              triage: 22,
              escalation: 23,
            },
          },
        ]),
      ),
      http.get('*/tickets', () =>
        HttpResponse.json([
          {
            id: 10,
            ticket_id: 'ticket-in-progress',
            workflow_id: 'wf-10',
            status: 'IN_PROGRESS',
            priority: 'medium',
            issue_text: 'Technician replacing damaged coolant hose',
            location_context: 'Mine site',
            assigned_tech: 'Tech C',
            assigned_supervisor: 'Sarah',
            evidence_json: '{}',
            offline_created: false,
            created_at: '2026-03-03T00:00:00Z',
            updated_at: '2026-03-03T00:20:00Z',
            synced_at: null,
          },
          {
            id: 11,
            ticket_id: 'ticket-pending',
            workflow_id: 'wf-11',
            status: 'PENDING_APPROVAL',
            priority: 'high',
            issue_text: 'Critical oil pressure fault',
            location_context: 'Quarry',
            assigned_tech: 'Tech D',
            assigned_supervisor: null,
            evidence_json: '{}',
            offline_created: false,
            created_at: '2026-03-03T00:00:00Z',
            updated_at: '2026-03-03T00:10:00Z',
            synced_at: null,
          },
        ]),
      ),
    )

    localStorage.setItem(
      'cummins_user',
      JSON.stringify({ id: 'supervisor-sarah', name: 'Sarah', role: 'supervisor' }),
    )

    renderWithProviders(<SupervisorDashboard />, '/supervisor')

    expect(await screen.findByText('77% confidence')).toBeInTheDocument()
    expect(await screen.findByText('HIGH RISK')).toBeInTheDocument()
    expect(await screen.findByText('Ticket Lifecycle')).toBeInTheDocument()
    expect(await screen.findByText('ticket-in-progress')).toBeInTheDocument()
    expect(await screen.findByText('Active Ticket Flow (2)')).toBeInTheDocument()
  })
})
