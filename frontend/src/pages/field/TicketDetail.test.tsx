import { screen } from '@testing-library/react'
import { http, HttpResponse } from 'msw'

import TicketDetail from './TicketDetail'
import { renderWithRoute } from '../../test/renderWithProviders'
import { server } from '../../test/server'

describe('TicketDetail', () => {
  it('loads latest workflow outputs and shows evidence suggestions after refresh', async () => {
    server.use(
      http.get('*/tickets/ticket-123/workflow/latest', () =>
        HttpResponse.json({
          ticket: {
            id: 3,
            ticket_id: 'ticket-123',
            workflow_id: 'wf-123',
            status: 'IN_PROGRESS',
            priority: 'medium',
            issue_text: 'Overheating warning',
            location_context: 'Construction site',
            assigned_tech: 'Tech C',
            assigned_supervisor: null,
            evidence_json: '{"fault_codes":["146"]}',
            offline_created: false,
            created_at: '2026-03-03T00:00:00Z',
            updated_at: null,
            synced_at: null,
          },
          outputs: {
            knowledge: {
              matched_codes: [],
              unmatched_codes: ['146'],
              highest_implied_risk: 'medium',
              context_block: 'Context',
              knowledge_base_size: 35,
            },
            evidence: {
              missing_evidence: ['coolant_level_visual'],
              steps: ['Check coolant level'],
              stop_and_escalate_if: ['Active steam'],
            },
            triage: {
              suspected_root_causes: ['Coolant leak'],
              risk_level: 'medium',
              recommended_next_steps: ['Inspect coolant hose'],
              confidence: 0.76,
              safety_notes: ['Do not open radiator cap while hot'],
            },
            escalation: {
              escalation_required: false,
              reason_codes: [],
              required_role: 'none',
              approval_required_for_actions: [],
            },
          },
          source_log_ids: {
            knowledge: 30,
            evidence: 31,
            triage: 32,
            escalation: 33,
          },
          last_decision_timestamp: '2026-03-03T00:02:00Z',
          approvals_summary: {
            total: 0,
            latest_action: null,
            latest_supervisor: null,
            latest_at: null,
          },
          approvals: [],
        }),
      ),
    )

    renderWithRoute(<TicketDetail />, '/field/ticket/:ticketId', '/field/ticket/ticket-123')

    expect(await screen.findByText('Evidence Still Needed')).toBeInTheDocument()
    expect(await screen.findByText('coolant level visual')).toBeInTheDocument()
  })
})
