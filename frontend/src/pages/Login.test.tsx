import { screen, fireEvent } from '@testing-library/react'
import { vi } from 'vitest'
import Login from './Login'
import { renderWithProviders } from '../test/renderWithProviders'

const mockNavigate = vi.fn()
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom')
  return { ...actual, useNavigate: () => mockNavigate }
})

describe('Login', () => {
  it('renders login form with name input and role buttons', () => {
    renderWithProviders(<Login />)
    expect(screen.getByPlaceholderText(/j\. martinez/i)).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: /field tech/i }).length).toBeGreaterThan(0)
    expect(screen.getAllByRole('button', { name: /supervisor/i }).length).toBeGreaterThan(0)
  })

  it('shows Cummins product name in heading', () => {
    renderWithProviders(<Login />)
    expect(screen.getAllByText(/Field Intelligence Platform/i).length).toBeGreaterThan(0)
  })

  it('shows Field Tech submit button by default', () => {
    renderWithProviders(<Login />)
    expect(screen.getByRole('button', { name: /enter as field tech/i })).toBeInTheDocument()
  })

  it('changes submit button text when supervisor role selected', () => {
    renderWithProviders(<Login />)
    const supBtn = screen.getByRole('button', { name: /supervisor/i })
    fireEvent.click(supBtn)
    expect(screen.getByRole('button', { name: /enter as supervisor/i })).toBeInTheDocument()
  })

  it('shows demo disclaimer', () => {
    renderWithProviders(<Login />)
    expect(screen.getByText(/demo only/i)).toBeInTheDocument()
  })
})
