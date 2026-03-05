import { screen } from '@testing-library/react'
import { http, HttpResponse } from 'msw'

import EscalationQueue from './EscalationQueue'
import { renderWithProviders } from '../../test/renderWithProviders'
import { server } from '../../test/server'

describe('EscalationQueue', () => {
  it('renders triage confidence from structured pending-approval data', async () => {
    server.use(
      http.get('*/approval/pending', () =>
        HttpResponse.json([
          {
            log: {
              id: 1,
              timestamp: '2026-03-03T00:00:00Z',
              workflow_id: 'wf-1',
              ticket_id: 'ticket-1',
              agent_name: 'EscalationAgent',
              agent_version: 'v1',
              input_json: '{}',
              output_json: '{"reason_codes":["LOW_CONFIDENCE"]}',
              escalation_required: true,
              status: 'pending_approval',
            },
            ticket: {
              id: 1,
              ticket_id: 'ticket-1',
              workflow_id: 'wf-1',
              status: 'PENDING_APPROVAL',
              priority: 'high',
              issue_text: 'Engine overheating',
              location_context: 'Remote site',
              assigned_tech: 'Tech A',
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
              recommended_next_steps: ['Inspect coolant hose'],
              confidence: 0.25,
              safety_notes: ['Do not open radiator cap when hot'],
            },
            evidence: {
              missing_evidence: ['coolant_level_visual'],
              steps: ['Check coolant level'],
              stop_and_escalate_if: ['Active steam'],
            },
            escalation: {
              escalation_required: true,
              reason_codes: ['LOW_CONFIDENCE'],
              required_role: 'supervisor',
              approval_required_for_actions: [],
            },
            source_log_ids: {
              knowledge: 10,
              evidence: 11,
              triage: 12,
              escalation: 13,
            },
          },
        ]),
      ),
    )

    localStorage.setItem(
      'cummins_user',
      JSON.stringify({ id: 'supervisor-sarah', name: 'Sarah', role: 'supervisor' }),
    )

    renderWithProviders(<EscalationQueue />, '/supervisor/escalations')

    expect(await screen.findByText('High Risk')).toBeInTheDocument()
    expect(await screen.findByText('Engine overheating')).toBeInTheDocument()
    expect(await screen.findByText(/1 pending approval/)).toBeInTheDocument()
  })
})
