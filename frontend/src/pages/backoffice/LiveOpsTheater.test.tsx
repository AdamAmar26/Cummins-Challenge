import { screen } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { beforeEach, vi } from 'vitest'

import LiveOpsTheater from './LiveOpsTheater'
import { renderWithProviders } from '../../test/renderWithProviders'
import { server } from '../../test/server'

let sentSocketEvent = false

vi.mock('../../hooks/useWebSocket', () => ({
  useWebSocket: (_role: string, onMessage: (msg: unknown) => void) => {
    if (!sentSocketEvent) {
      sentSocketEvent = true
      setTimeout(() => {
        onMessage({
          type: 'WORKFLOW_EVENT',
          source_mode: 'fallback',
          workflow_state: 'running',
          event: {
            event_id: 99,
            workflow_id: 'wf-live-1',
            ticket_id: 'ticket-live-1',
            event_type: 'FALLBACK_ENGAGED',
            agent_name: 'TriageAgent',
            stage: 'triage',
            timestamp: '2026-03-03T00:01:30Z',
            started_at: null,
            ended_at: null,
            duration_ms: null,
            confidence: null,
            risk_level: 'unknown',
            reason_codes: ['LLM_UNAVAILABLE'],
            payload: { source_mode: 'fallback', reason: 'LLM_UNAVAILABLE' },
          },
        })
      }, 0)
    }
    return true
  },
}))

describe('LiveOpsTheater', () => {
  beforeEach(() => {
    sentSocketEvent = false
  })

  it('renders timeline and appends incoming workflow events', async () => {
    server.use(
      http.get('*/tickets', () =>
        HttpResponse.json([
          {
            id: 1,
            ticket_id: 'ticket-live-1',
            workflow_id: 'wf-live-1',
            status: 'TRIAGING',
            priority: 'high',
            issue_text: 'Engine overheating warning',
            location_context: 'Mine site',
            assigned_tech: 'Tech A',
            assigned_supervisor: null,
            evidence_json: '{}',
            offline_created: false,
            created_at: '2026-03-03T00:00:00Z',
            updated_at: '2026-03-03T00:00:30Z',
            synced_at: null,
          },
        ]),
      ),
      http.get('*/tickets/:ticketId/workflow/timeline', () =>
        HttpResponse.json({
          workflow_id: 'wf-live-1',
          ticket_id: 'ticket-live-1',
          events: [
            {
              event_id: 1,
              workflow_id: 'wf-live-1',
              ticket_id: 'ticket-live-1',
              event_type: 'WORKFLOW_STARTED',
              agent_name: null,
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
              workflow_id: 'wf-live-1',
              ticket_id: 'ticket-live-1',
              event_type: 'AGENT_STARTED',
              agent_name: 'KnowledgeAgent',
              stage: 'knowledge',
              timestamp: '2026-03-03T00:00:10Z',
              started_at: '2026-03-03T00:00:10Z',
              ended_at: null,
              duration_ms: null,
              confidence: null,
              risk_level: null,
              reason_codes: [],
              payload: {},
            },
          ],
        }),
      ),
      http.get('*/workflows/wf-live-1/status', () =>
        HttpResponse.json({
          workflow_id: 'wf-live-1',
          ticket_id: 'ticket-live-1',
          current_stage: 'knowledge',
          last_event_type: 'AGENT_STARTED',
          state: 'running',
          started_at: '2026-03-03T00:00:00Z',
          updated_at: '2026-03-03T00:00:10Z',
          duration_ms: 10_000,
          eta_seconds: 80,
        }),
      ),
    )

    renderWithProviders(<LiveOpsTheater />, '/supervisor/live?ticketId=ticket-live-1&workflowId=wf-live-1')

    expect(await screen.findByText('Workflow Timeline')).toBeInTheDocument()
    expect(await screen.findByText('Workflow started')).toBeInTheDocument()
    expect(await screen.findByText('Fallback engaged')).toBeInTheDocument()
    expect(await screen.findAllByText('Fallback')).not.toHaveLength(0)
  })
})
