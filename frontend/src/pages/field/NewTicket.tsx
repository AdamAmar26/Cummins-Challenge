import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronLeft, Zap, Plus, Trash2 } from 'lucide-react'
function uuidv4(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0
    const v = c === 'x' ? r : (r & 0x3) | 0x8
    return v.toString(16)
  })
}
import { useAuth } from '../../context/AuthContext'
import { useOnlineStatus } from '../../hooks/useOnlineStatus'
import { createTicket, runWorkflow } from '../../services/api'
import { enqueue } from '../../services/syncQueue'
import { db } from '../../services/offlineDb'

const LOCATIONS = [
  'Remote construction site',
  'Agricultural field site',
  'Mining operation',
  'Highway roadside',
  'Logging site',
  'Quarry operation',
  'Desert construction site',
  'Offshore support dock',
]

const COMMON_FAULT_CODES = [
  { code: '146', label: '146 – Coolant Temp High (Moderate)' },
  { code: '151', label: '151 – Coolant Temp High (Critical)' },
  { code: '143', label: '143 – Oil Pressure Low (Critical)' },
  { code: '415', label: '415 – Oil Pressure Low' },
  { code: '195', label: '195 – Coolant Level Fault' },
  { code: '125', label: '125 – Intake Pressure Low' },
  { code: '111', label: '111 – ECM Critical Failure' },
  { code: '227', label: '227 – Sensor Supply Voltage Low' },
]

export default function NewTicket() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const isOnline = useOnlineStatus()

  const [issueText, setIssueText] = useState('')
  const [location, setLocation] = useState('')
  const [priority, setPriority] = useState('medium')
  const [faultCodes, setFaultCodes] = useState<string[]>([])
  const [customCode, setCustomCode] = useState('')
  const [coolantTemp, setCoolantTemp] = useState('')
  const [oilLevel, setOilLevel] = useState('')
  const [notes, setNotes] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const toggleFaultCode = (code: string) => {
    setFaultCodes((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code],
    )
  }

  const addCustomCode = () => {
    const c = customCode.trim()
    if (c && !faultCodes.includes(c)) {
      setFaultCodes((prev) => [...prev, c])
      setCustomCode('')
    }
  }

  const buildEvidence = () => {
    const ev: Record<string, unknown> = {}
    if (faultCodes.length > 0) ev.fault_codes = faultCodes
    if (coolantTemp) ev.coolant_temp_c = parseFloat(coolantTemp)
    if (oilLevel) ev.oil_level = oilLevel
    if (notes) ev.technician_notes = notes
    return ev
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSubmitting(true)
    setError(null)

    const ticket_id = uuidv4()
    const workflow_id = uuidv4()
    const evidence = buildEvidence()

    if (!isOnline) {
      // Store offline
      await db.tickets.add({
        ticket_id,
        workflow_id,
        issue_text: issueText,
        evidence,
        location_context: location || undefined,
        priority,
        status: 'DRAFT',
        assigned_tech: user?.name,
        offline_created: true,
        created_at: new Date().toISOString(),
        synced: false,
      })
      await enqueue('create_ticket', {
        ticket_id,
        workflow_id,
        issue_text: issueText,
        evidence,
        location_context: location || undefined,
        priority,
        assigned_tech: user?.name,
        offline_created: true,
      })
      setSubmitting(false)
      navigate('/field')
      return
    }

    try {
      // Create ticket record
      await createTicket({
        ticket_id,
        workflow_id,
        issue_text: issueText,
        evidence,
        location_context: location || undefined,
        priority,
        assigned_tech: user?.name,
        offline_created: false,
      })

      // Run full AI workflow
      const result = await runWorkflow({
        workflow_id,
        ticket_id,
        issue_text: issueText,
        evidence,
        location_context: location || undefined,
      })

      if (result.status === 'PENDING_APPROVAL') {
        navigate(`/field/ticket/${ticket_id}/wait`, {
          state: { result, ticket_id },
        })
      } else {
        navigate(`/field/ticket/${ticket_id}`, {
          state: { result },
        })
      }
    } catch (err: unknown) {
      // Check if the backend returned 503 LLM_UNAVAILABLE.
      // In that case the ticket IS already on the server (just pending escalation),
      // so we must NOT create a duplicate in IndexedDB. Navigate to EscalationWait instead.
      const axiosErr = err as { response?: { status?: number; data?: { error?: string; log_id?: number } } }
      if (axiosErr?.response?.status === 503 && axiosErr?.response?.data?.error === 'LLM_UNAVAILABLE') {
        navigate(`/field/ticket/${ticket_id}/wait`, {
          state: {
            result: {
              evidence: null,
              triage: null,
              escalation: {
                escalation_required: true,
                reason_codes: ['LLM_UNAVAILABLE'],
                required_role: 'supervisor',
                approval_required_for_actions: [],
              },
              status: 'PENDING_APPROVAL',
              next_action: 'AI service unavailable — awaiting supervisor manual review.',
            },
            ticket_id,
          },
        })
        return
      }

      setError('Failed to submit ticket. Storing offline.')
      // For all other errors: ticket may not have reached the server — store locally
      await db.tickets.add({
        ticket_id,
        workflow_id,
        issue_text: issueText,
        evidence,
        location_context: location || undefined,
        priority,
        status: 'DRAFT',
        assigned_tech: user?.name,
        offline_created: true,
        created_at: new Date().toISOString(),
        synced: false,
      })
      await enqueue('create_ticket', {
        ticket_id,
        workflow_id,
        issue_text: issueText,
        evidence,
        location_context: location || undefined,
        priority,
        assigned_tech: user?.name,
        offline_created: true,
      })
      setTimeout(() => navigate('/field'), 1500)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="app-shell">
      <header className="page-header">
        <button onClick={() => navigate('/field')} className="text-slate-200 hover:text-white">
          <ChevronLeft size={24} />
        </button>
        <h1 className="text-lg font-bold">New Service Ticket</h1>
        <div className="w-6" />
      </header>

      <form onSubmit={handleSubmit} className="content-reveal max-w-lg mx-auto px-4 py-6 space-y-5">
        {!isOnline && (
          <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-sm text-amber-800">
            ⚡ Offline mode — ticket will be synced when connectivity returns
          </div>
        )}

        {/* Issue description */}
        <div>
          <label className="label">Issue Description *</label>
          <textarea
            className="input-field resize-none"
            rows={3}
            placeholder="Describe what's wrong with the engine…"
            value={issueText}
            onChange={(e) => setIssueText(e.target.value)}
            required
          />
        </div>

        {/* Location */}
        <div>
          <label className="label">Location Context</label>
          <select
            className="input-field"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
          >
            <option value="">Select location…</option>
            {LOCATIONS.map((l) => (
              <option key={l} value={l}>{l}</option>
            ))}
          </select>
        </div>

        {/* Priority */}
        <div>
          <label className="label">Priority</label>
          <div className="grid grid-cols-3 gap-2">
            {(['low', 'medium', 'high'] as const).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPriority(p)}
                className={`rounded-lg border-2 py-2 text-sm font-semibold capitalize transition ${
                  priority === p
                    ? p === 'high'
                      ? 'border-red-500 bg-red-50 text-red-700'
                      : p === 'medium'
                      ? 'border-amber-500 bg-amber-50 text-amber-700'
                      : 'border-green-500 bg-green-50 text-green-700'
                    : 'border-gray-200 text-gray-500'
                }`}
              >
                {p}
              </button>
            ))}
          </div>
        </div>

        {/* Evidence section */}
        <div className="card space-y-4">
          <h3 className="text-sm font-semibold text-gray-700">Evidence Collection</h3>

          {/* Fault codes */}
          <div>
            <label className="label">Fault Codes (ECM)</label>
            <div className="grid grid-cols-1 gap-1.5 mb-2">
              {COMMON_FAULT_CODES.map(({ code, label }) => (
                <label key={code} className="flex items-center gap-2 text-sm cursor-pointer">
                  <input
                    type="checkbox"
                    checked={faultCodes.includes(code)}
                    onChange={() => toggleFaultCode(code)}
                    className="rounded text-blue-600"
                  />
                  <span className="text-gray-700">{label}</span>
                </label>
              ))}
            </div>
            <div className="flex gap-2">
              <input
                className="input-field flex-1 text-sm"
                placeholder="Other code…"
                value={customCode}
                onChange={(e) => setCustomCode(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addCustomCode())}
              />
              <button type="button" onClick={addCustomCode} className="btn-secondary px-3">
                <Plus size={16} />
              </button>
            </div>
            {faultCodes.length > 0 && (
              <div className="flex flex-wrap gap-1 mt-2">
                {faultCodes.map((c) => (
                  <span
                    key={c}
                    className="inline-flex items-center gap-1 bg-blue-100 text-blue-800 text-xs px-2 py-0.5 rounded-full"
                  >
                    {c}
                    <button type="button" onClick={() => toggleFaultCode(c)}>
                      <Trash2 size={10} />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Sensor readings */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Coolant Temp (°C)</label>
              <input
                type="number"
                className="input-field"
                placeholder="e.g. 105"
                value={coolantTemp}
                onChange={(e) => setCoolantTemp(e.target.value)}
              />
            </div>
            <div>
              <label className="label">Oil Level</label>
              <select
                className="input-field"
                value={oilLevel}
                onChange={(e) => setOilLevel(e.target.value)}
              >
                <option value="">Unknown</option>
                <option value="normal">Normal</option>
                <option value="low">Low</option>
                <option value="critically_low">Critically Low</option>
              </select>
            </div>
          </div>

          <div>
            <label className="label">Additional Notes</label>
            <textarea
              className="input-field resize-none"
              rows={2}
              placeholder="Any other observations…"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>
        </div>

        {error && (
          <div className="rounded-lg bg-red-50 border border-red-200 p-3 text-sm text-red-700">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={submitting || !issueText.trim()}
          className="btn-primary w-full py-3 text-base"
        >
          {submitting ? (
            <>
              <Zap size={18} className="animate-pulse" />
              Running AI Analysis…
            </>
          ) : (
            <>
              <Zap size={18} />
              {isOnline ? 'Submit & Analyse with AI' : 'Save Offline'}
            </>
          )}
        </button>
      </form>
    </div>
  )
}
