import { screen } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { vi } from 'vitest'

import FieldDashboard from './Dashboard'
import { renderWithProviders } from '../../test/renderWithProviders'
import { server } from '../../test/server'

vi.mock('../../hooks/useOnlineStatus', () => ({
  useOnlineStatus: () => true,
}))

vi.mock('../../services/offlineDb', () => ({
  db: {
    tickets: { toArray: async () => [] },
    syncQueue: { toArray: async () => [], count: async () => 0, bulkDelete: async () => {} },
    triageCache: { toArray: async () => [] },
  },
}))

vi.mock('../../services/syncQueue', () => ({
  queueLength: async () => 0,
  flushQueue: async () => ({ processed: 0, conflicts: 0 }),
  enqueue: async () => 'mock-id',
}))

const mockTicket = {
  id: 1,
  ticket_id: 'TKT-99001',
  workflow_id: 'wf-001',
  status: 'IN_PROGRESS',
  priority: 'high',
  issue_text: 'Engine overheating at mining site',
  location_context: 'Remote mine',
  assigned_tech: 'J. Martinez',
  assigned_supervisor: null,
  evidence_json: '{"fault_codes":["151"]}',
  offline_created: false,
  created_at: new Date().toISOString(),
  updated_at: null,
  synced_at: null,
}

describe('FieldDashboard', () => {
  beforeEach(() => {
    localStorage.setItem(
      'cummins_user',
      JSON.stringify({ id: 'tech-jmartinez', name: 'J. Martinez', role: 'tech' }),
    )
  })

  it('renders field operations header with user name', async () => {
    server.use(
      http.get('*/tickets', () => HttpResponse.json([])),
    )
    renderWithProviders(<FieldDashboard />)
    expect(await screen.findByText('J. Martinez')).toBeInTheDocument()
    expect(screen.getByText(/field operations/i)).toBeInTheDocument()
  })

  it('shows Report New Issue button', async () => {
    server.use(
      http.get('*/tickets', () => HttpResponse.json([])),
    )
    renderWithProviders(<FieldDashboard />)
    expect(await screen.findByRole('button', { name: /report new issue/i })).toBeInTheDocument()
  })

  it('renders ticket in the list when tickets are returned', async () => {
    server.use(
      http.get('*/tickets', () => HttpResponse.json([mockTicket])),
    )
    renderWithProviders(<FieldDashboard />)
    expect(await screen.findByText('Engine overheating at mining site')).toBeInTheDocument()
    expect(await screen.findByText('TKT-99001')).toBeInTheDocument()
  })

  it('shows empty state when no tickets', async () => {
    server.use(
      http.get('*/tickets', () => HttpResponse.json([])),
    )
    renderWithProviders(<FieldDashboard />)
    expect(await screen.findByText(/no active tickets/i)).toBeInTheDocument()
  })

  it('shows Live Service Performance panel', async () => {
    server.use(
      http.get('*/tickets', () => HttpResponse.json([mockTicket])),
    )
    renderWithProviders(<FieldDashboard />)
    expect(await screen.findByText(/live service performance/i)).toBeInTheDocument()
  })

  it('shows KPI counts for active and pending tickets', async () => {
    server.use(
      http.get('*/tickets', () => HttpResponse.json([mockTicket])),
    )
    renderWithProviders(<FieldDashboard />)
    const activeItems = await screen.findAllByText('Active')
    expect(activeItems.length).toBeGreaterThan(0)
    const pendingItems = await screen.findAllByText('Pending')
    expect(pendingItems.length).toBeGreaterThan(0)
    const resolvedItems = await screen.findAllByText('Resolved')
    expect(resolvedItems.length).toBeGreaterThan(0)
  })
})
