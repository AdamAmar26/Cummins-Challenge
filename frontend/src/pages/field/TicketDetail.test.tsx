import { screen, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { vi } from 'vitest'

import TicketDetail from './TicketDetail'
import { renderWithRoute } from '../../test/renderWithProviders'
import { server } from '../../test/server'

vi.mock('../../hooks/useWebSocket', () => ({
  useWebSocket: () => false,
}))

const ticketObj = {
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
}

describe('TicketDetail', () => {
  it('loads latest workflow outputs and shows evidence suggestions after refresh', async () => {
    server.use(
      http.get('*/tickets/:ticketId/workflow/latest', () =>
        HttpResponse.json({
          ticket: ticketObj,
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
      http.get('*/tickets/:ticketId/workflow/timeline', () =>
        HttpResponse.json({
          workflow_id: 'wf-123',
          ticket_id: 'ticket-123',
          events: [
            {
              event_id: 1,
              workflow_id: 'wf-123',
              ticket_id: 'ticket-123',
              event_type: 'WORKFLOW_STARTED',
              stage: 'workflow',
              timestamp: '2026-03-03T00:00:00Z',
              started_at: '2026-03-03T00:00:00Z',
              ended_at: null,
              duration_ms: null,
              confidence: null,
              risk_level: null,
              reason_codes: [],
              payload: { source_mode: 'llm' },
            },
            {
              event_id: 2,
              workflow_id: 'wf-123',
              ticket_id: 'ticket-123',
              event_type: 'AGENT_COMPLETED',
              stage: 'triage',
              timestamp: '2026-03-03T00:01:00Z',
              started_at: null,
              ended_at: null,
              duration_ms: 45000,
              confidence: 0.76,
              risk_level: 'medium',
              reason_codes: [],
              payload: { source_mode: 'llm' },
            },
          ],
        }),
      ),
      http.get('*/tickets/:ticketId', () =>
        HttpResponse.json({
          ticket: ticketObj,
          decision_logs: [],
          approvals: [],
        }),
      ),
    )

    renderWithRoute(<TicketDetail />, '/field/ticket/:ticketId', '/field/ticket/ticket-123')

    expect(await screen.findByText('Evidence Still Needed')).toBeInTheDocument()
    expect(await screen.findByText('coolant level visual')).toBeInTheDocument()
    expect(await screen.findByText('Live Workflow')).toBeInTheDocument()
    expect(await screen.findByText('AGENT COMPLETED')).toBeInTheDocument()
  })

  it('shows ticket info even when workflow/latest returns 404', async () => {
    server.use(
      http.get('*/tickets/:ticketId/workflow/latest', () =>
        new HttpResponse(null, { status: 404 }),
      ),
      http.get('*/tickets/:ticketId/workflow/timeline', () =>
        new HttpResponse(null, { status: 404 }),
      ),
      http.get('*/tickets/:ticketId', () =>
        HttpResponse.json({
          ticket: ticketObj,
          decision_logs: [],
          approvals: [],
        }),
      ),
    )

    renderWithRoute(<TicketDetail />, '/field/ticket/:ticketId', '/field/ticket/ticket-123')

    await waitFor(() => {
      expect(screen.getByText('No AI analysis available yet')).toBeInTheDocument()
    })
    expect(screen.getByText('ticket-123')).toBeInTheDocument()
  })

  it('shows not found when the ticket itself 404s', async () => {
    server.use(
      http.get('*/tickets/:ticketId/workflow/latest', () =>
        new HttpResponse(null, { status: 404 }),
      ),
      http.get('*/tickets/:ticketId/workflow/timeline', () =>
        new HttpResponse(null, { status: 404 }),
      ),
      http.get('*/tickets/:ticketId', () =>
        new HttpResponse(JSON.stringify({ detail: 'Ticket not found' }), { status: 404 }),
      ),
    )

    renderWithRoute(<TicketDetail />, '/field/ticket/:ticketId', '/field/ticket/missing-ticket')

    expect(await screen.findByText('Ticket not found')).toBeInTheDocument()
    expect(await screen.findByText(/does not exist/)).toBeInTheDocument()
  })
})
