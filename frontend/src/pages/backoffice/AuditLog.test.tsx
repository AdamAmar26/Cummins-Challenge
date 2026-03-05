import { screen } from '@testing-library/react'
import { http, HttpResponse } from 'msw'

import AuditLog from './AuditLog'
import { renderWithProviders } from '../../test/renderWithProviders'
import { server } from '../../test/server'

const mockLog = {
  id: 1,
  timestamp: '2026-03-01T10:00:00Z',
  workflow_id: 'wf-audit-1',
  ticket_id: 'TKT-12345',
  agent_name: 'TriageAgent',
  agent_version: 'v2',
  input_json: '{"issue_text":"Engine overheating"}',
  output_json: '{"risk_level":"high","confidence":0.82}',
  confidence: 0.82,
  escalation_required: true,
  status: 'pending_approval',
  human_approver: null,
  notes: null,
}

describe('AuditLog', () => {
  beforeEach(() => {
    localStorage.setItem(
      'cummins_user',
      JSON.stringify({ id: 'supervisor-sarah', name: 'Sarah', role: 'supervisor' }),
    )
  })

  it('renders the audit log header', async () => {
    server.use(
      http.get('*/logs', () =>
        HttpResponse.json({ total: 0, logs: [] }),
      ),
    )
    renderWithProviders(<AuditLog />)
    expect(await screen.findByRole('heading', { name: /audit log/i })).toBeInTheDocument()
  })

  it('shows decision log entries when data is available', async () => {
    server.use(
      http.get('*/logs', () =>
        HttpResponse.json({ total: 1, logs: [mockLog] }),
      ),
    )
    renderWithProviders(<AuditLog />)
    // ticket_id is shown truncated with ellipsis
    expect(await screen.findByText(/TKT-12345/)).toBeInTheDocument()
    const triageItems = await screen.findAllByText('TriageAgent')
    expect(triageItems.length).toBeGreaterThan(0)
  })

  it('shows empty state when no logs exist', async () => {
    server.use(
      http.get('*/logs', () =>
        HttpResponse.json({ total: 0, logs: [] }),
      ),
    )
    renderWithProviders(<AuditLog />)
    expect(await screen.findByText(/no log entries found/i)).toBeInTheDocument()
  })

  it('shows total count in header', async () => {
    server.use(
      http.get('*/logs', () =>
        HttpResponse.json({ total: 42, logs: [mockLog] }),
      ),
    )
    renderWithProviders(<AuditLog />)
    expect(await screen.findByText(/42 decision records/i)).toBeInTheDocument()
  })
})
