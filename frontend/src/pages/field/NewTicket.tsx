import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronLeft, Zap, Plus, Trash2, AlertCircle } from 'lucide-react'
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

const OIL_LEVEL_OPTIONS = ['normal', 'low', 'critically_low'] as const
const COOLANT_LEVEL_OPTIONS = ['low', 'normal', 'high'] as const
const RADIATOR_CAP_OPTIONS = ['normal', 'loose', 'damaged'] as const
const HOSE_LEAK_OPTIONS = ['none', 'minor', 'major'] as const
const FAN_BELT_OPTIONS = ['normal', 'loose', 'tight', 'frayed'] as const
const OIL_COLOR_OPTIONS = ['normal_dark', 'milky', 'foamy'] as const
const VISIBLE_LEAK_OPTIONS = ['none', 'coolant', 'oil', 'mixed'] as const

// Demo ticket scenarios with template data
const DEMO_SCENARIOS = [
  {
    id: 'overheating_critical',
    title: 'Critical Engine Overheating',
    description: 'High coolant temperature with visible steam - requires immediate escalation',
    data: {
      issueText: 'Engine temperature gauge in red zone. Steam visible from under hood. Engine making knocking noise.',
  location: 'Remote construction site',
    priority: 'high',
      faultCodes: ['151', '195'],
      coolantTemp: '113',
      oilTemp: '126',
      oilLevel: 'normal',
  coolantLevelVisual: 'low',
      radiatorCapCondition: 'normal',
 hoseLeakInspection: 'none',
      fanBeltTension: 'normal',
 oilColorCheck: 'normal_dark',
      visibleLeakInspection: 'none',
    ambientTemp: '31',
      batteryVoltage: '24.2',
    engineHours: '3200',
      rpmAtFault: '800',
      loadPct: '78',
      notes: 'Engine overheating with steam emission and knocking - possible head gasket failure or coolant loss.',
    },
  },
  {
    id: 'low_oil_critical',
    title: 'Critical Low Oil Pressure',
    description: 'Oil pressure critically low with audible engine noise - safety critical',
 data: {
      issueText: 'Low oil pressure warning light flashing. Engine running rough, unusual tapping noise.',
      location: 'Mining operation',
      priority: 'high',
      faultCodes: ['415', '143'],
      coolantTemp: '83',
      oilTemp: '95',
      oilLevel: 'critically_low',
   coolantLevelVisual: 'normal',
    radiatorCapCondition: 'normal',
      hoseLeakInspection: 'none',
    fanBeltTension: 'normal',
      oilColorCheck: 'normal_dark',
      visibleLeakInspection: 'none',
      ambientTemp: '28',
      batteryVoltage: '24.5',
      engineHours: '2800',
  rpmAtFault: '1200',
      loadPct: '85',
      notes: 'Critically low oil pressure with engine tapping noise indicates imminent bearing failure risk.',
    },
  },
  {
    id: 'coolant_leak',
    title: 'Coolant Leak Detection',
    description: 'Visible coolant leak with temperature rise - moderate priority',
    data: {
      issueText: 'Coolant puddle under engine after overnight parking. No warning lights yet.',
      location: 'Highway roadside',
      priority: 'medium',
      faultCodes: [],
      coolantTemp: '102',
      oilTemp: '98',
      oilLevel: 'normal',
      coolantLevelVisual: 'low',
      radiatorCapCondition: 'normal',
      hoseLeakInspection: 'minor',
      fanBeltTension: 'normal',
    oilColorCheck: 'normal_dark',
      visibleLeakInspection: 'coolant',
      ambientTemp: '32',
 batteryVoltage: '24.0',
      engineHours: '5500',
      rpmAtFault: '800',
      loadPct: '45',
      notes: 'Visible green/orange coolant under engine. Temperature stable but leak requires attention.',
    },
  },
  {
    id: 'fuel_system_fault',
    title: 'Fuel System Pressure Loss',
    description: 'Low fuel pressure with engine derate - operational impact',
    data: {
      issueText: 'Fuel rail pressure fault. Engine derated. White smoke from exhaust under load.',
      location: 'Quarry operation',
      priority: 'high',
   faultCodes: ['157', '559', '2634'],
      coolantTemp: '85',
      oilTemp: '92',
  oilLevel: 'normal',
      coolantLevelVisual: 'normal',
      radiatorCapCondition: 'normal',
      hoseLeakInspection: 'none',
      fanBeltTension: 'normal',
      oilColorCheck: 'normal_dark',
      visibleLeakInspection: 'none',
      ambientTemp: '35',
      batteryVoltage: '24.0',
      engineHours: '4100',
      rpmAtFault: '1500',
      loadPct: '72',
    notes: 'Multiple fuel system fault codes with white exhaust smoke under load - fuel pressure or injector issue.',
    },
  },
  {
    id: 'electrical_fault',
    title: 'Electrical System Failure',
    description: 'Low battery voltage with multiple electrical codes',
    data: {
issueText: 'ECM fault light ON. Multiple fault codes appearing simultaneously. Engine running erratically.',
      location: 'Remote construction site',
      priority: 'high',
      faultCodes: ['111', '227'],
   coolantTemp: '82',
      oilTemp: '88',
      oilLevel: 'normal',
      coolantLevelVisual: 'normal',
      radiatorCapCondition: 'normal',
      hoseLeakInspection: 'none',
      fanBeltTension: 'normal',
      oilColorCheck: 'normal_dark',
      visibleLeakInspection: 'none',
      ambientTemp: '30',
      batteryVoltage: '11.1',
      engineHours: '6200',
      rpmAtFault: '800',
      loadPct: '20',
      notes: 'Low battery voltage (11.1V) with ECM critical failure code - alternator or battery failure.',
    },
  },
  {
    id: 'turbo_fault',
    title: 'Turbocharger Boost Loss',
    description: 'Reduced boost pressure with power derate',
    data: {
      issueText: 'Engine lacking power. Black smoke from exhaust. Boost pressure lower than normal.',
      location: 'Desert construction site',
      priority: 'medium',
 faultCodes: ['125', '3714'],
      coolantTemp: '94',
      oilTemp: '110',
      oilLevel: 'normal',
      coolantLevelVisual: 'normal',
      radiatorCapCondition: 'normal',
      hoseLeakInspection: 'none',
      fanBeltTension: 'tight',
      oilColorCheck: 'normal_dark',
      visibleLeakInspection: 'none',
      ambientTemp: '38',
      batteryVoltage: '24.3',
  engineHours: '3900',
      rpmAtFault: '1800',
   loadPct: '68',
      notes: 'Low boost pressure with black exhaust smoke indicates turbo seal leak or wastegate issue.',
    },
  },
  {
    id: 'preventive_maintenance',
    title: 'Preventive Maintenance (Low Priority)',
    description: 'Scheduled service - should not escalate',
    data: {
      issueText: 'Scheduled 500-hour service due. Oil change and filter replacement needed.',
      location: 'Quarry operation',
  priority: 'low',
faultCodes: [],
    coolantTemp: '84',
      oilTemp: '86',
  oilLevel: 'normal',
      coolantLevelVisual: 'normal',
      radiatorCapCondition: 'normal',
      hoseLeakInspection: 'none',
      fanBeltTension: 'normal',
      oilColorCheck: 'normal_dark',
 visibleLeakInspection: 'none',
      ambientTemp: '28',
      batteryVoltage: '24.0',
      engineHours: '4000',
      rpmAtFault: '800',
      loadPct: '30',
      notes: 'Routine maintenance window - all systems normal.',
    },
  },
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
  const [oilTemp, setOilTemp] = useState('')
  const [oilLevel, setOilLevel] = useState('')
  const [coolantLevelVisual, setCoolantLevelVisual] = useState('')
  const [radiatorCapCondition, setRadiatorCapCondition] = useState('')
  const [hoseLeakInspection, setHoseLeakInspection] = useState('')
  const [fanBeltTension, setFanBeltTension] = useState('')
  const [oilColorCheck, setOilColorCheck] = useState('')
  const [visibleLeakInspection, setVisibleLeakInspection] = useState('')
  const [ambientTemp, setAmbientTemp] = useState('')
  const [batteryVoltage, setBatteryVoltage] = useState('')
  const [engineHours, setEngineHours] = useState('')
  const [rpmAtFault, setRpmAtFault] = useState('')
  const [loadPct, setLoadPct] = useState('')
  const [notes, setNotes] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [showDemoModal, setShowDemoModal] = useState(false)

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

  const loadDemoTicket = (scenarioId: string) => {
    const scenario = DEMO_SCENARIOS.find((s) => s.id === scenarioId)
    if (!scenario) return

    const d = scenario.data
    setIssueText(d.issueText)
    setLocation(d.location)
    setPriority(d.priority as 'low' | 'medium' | 'high')
 setFaultCodes(d.faultCodes)
    setCoolantTemp(d.coolantTemp)
    setOilTemp(d.oilTemp)
    setOilLevel(d.oilLevel)
    setCoolantLevelVisual(d.coolantLevelVisual)
    setRadiatorCapCondition(d.radiatorCapCondition)
    setHoseLeakInspection(d.hoseLeakInspection)
    setFanBeltTension(d.fanBeltTension)
    setOilColorCheck(d.oilColorCheck)
    setVisibleLeakInspection(d.visibleLeakInspection)
    setAmbientTemp(d.ambientTemp)
    setBatteryVoltage(d.batteryVoltage)
    setEngineHours(d.engineHours)
    setRpmAtFault(d.rpmAtFault)
    setLoadPct(d.loadPct)
    setNotes(d.notes)
    setShowDemoModal(false)
  }

  const buildEvidence = () => {
    const ev: Record<string, unknown> = {}

    ev.fault_codes = faultCodes
    ev.fault_codes_from_ecm = faultCodes
    ev.coolant_temp_c = parseFloat(coolantTemp)
    ev.engine_coolant_temp_reading = parseFloat(coolantTemp)
    ev.oil_temp_c = parseFloat(oilTemp)
    ev.oil_level = oilLevel
    ev.coolant_level_visual = coolantLevelVisual
    ev.radiator_cap_condition = radiatorCapCondition
    ev.hose_leak_inspection = hoseLeakInspection
    ev.fan_belt_tension = fanBeltTension
    ev.oil_color_check = oilColorCheck
    ev.oil_level_and_colour = `${oilLevel}_${oilColorCheck}`
    ev.visible_leak_inspection = visibleLeakInspection
    ev.ambient_temp_c = parseFloat(ambientTemp)
    ev.battery_voltage = parseFloat(batteryVoltage)
    ev.engine_hours = parseFloat(engineHours)
    ev.rpm_at_fault = parseFloat(rpmAtFault)
    ev.load_pct = parseFloat(loadPct)
    ev.technician_notes = notes.trim()

    return ev
  }

  const hasRequiredEvidence = Boolean(
    issueText.trim()
      && location
      && faultCodes.length > 0
      && coolantTemp
      && oilTemp
      && oilLevel
      && coolantLevelVisual
      && radiatorCapCondition
      && hoseLeakInspection
      && fanBeltTension
      && oilColorCheck
      && visibleLeakInspection
      && ambientTemp
      && batteryVoltage
      && engineHours
      && rpmAtFault
      && loadPct
      && notes.trim(),
  )

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    if (!hasRequiredEvidence) {
      setError('Complete all required fields before submitting the issue.')
      return
    }

    setSubmitting(true)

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

      <form onSubmit={handleSubmit} className="content-reveal max-w-3xl mx-auto px-4 py-6 space-y-5">
        {!isOnline && (
          <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-sm text-amber-800">
            ⚡ Offline mode — ticket will be synced when connectivity returns
          </div>
        )}

     {/* Demo Ticket Loader Button */}
        <div className="flex gap-2">
          <button
            type="button"
   onClick={() => setShowDemoModal(true)}
   className="btn-secondary flex items-center gap-2"
  >
            <AlertCircle size={16} />
 Load Demo Ticket
     </button>
     </div>

        {/* Demo Modal */}
        {showDemoModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
 <div className="rounded-xl bg-white shadow-xl max-w-lg w-full mx-4 max-h-[80vh] overflow-y-auto">
    <div className="sticky top-0 bg-white border-b p-4 flex items-center justify-between">
    <h2 className="text-lg font-bold">Select Demo Scenario</h2>
     <button
          type="button"
        onClick={() => setShowDemoModal(false)}
     className="text-gray-500 hover:text-gray-700"
       >
      ✕
     </button>
       </div>
     <div className="p-4 space-y-2">
         {DEMO_SCENARIOS.map((scenario) => (
      <button
              key={scenario.id}
           type="button"
              onClick={() => loadDemoTicket(scenario.id)}
   className="w-full text-left p-3 rounded-lg border border-gray-200 hover:border-blue-500 hover:bg-blue-50 transition"
           >
     <div className="font-semibold text-gray-900">{scenario.title}</div>
  <div className="text-sm text-gray-600 mt-1">{scenario.description}</div>
          </button>
 ))}
              </div>
 </div>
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
          <label className="label">Location Context *</label>
          <select
            className="input-field"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            required
          >
            <option value="">Select location…</option>
            {LOCATIONS.map((l) => (
              <option key={l} value={l}>{l}</option>
            ))}
          </select>
        </div>

        {/* Priority */}
        <div>
          <label className="label">Priority *</label>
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
          <p className="text-xs text-gray-500">
            All evidence fields are required so AI confidence and risk scoring can vary accurately by situation.
          </p>

          {/* Fault codes */}
          <div>
            <label className="label">Fault Codes (ECM) *</label>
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
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="label">Coolant Temp (°C) *</label>
              <input
                type="number"
                className="input-field"
                placeholder="e.g. 105"
                value={coolantTemp}
                onChange={(e) => setCoolantTemp(e.target.value)}
                min={-40}
                max={200}
                step="0.1"
                required
              />
            </div>
            <div>
              <label className="label">Oil Temp (°C) *</label>
              <input
                type="number"
                className="input-field"
                placeholder="e.g. 126"
                value={oilTemp}
                onChange={(e) => setOilTemp(e.target.value)}
                min={-40}
                max={220}
                step="0.1"
                required
              />
            </div>
            <div>
              <label className="label">Oil Level *</label>
              <select
                className="input-field"
                value={oilLevel}
                onChange={(e) => setOilLevel(e.target.value)}
                required
              >
                <option value="">Select oil level…</option>
                {OIL_LEVEL_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>{opt.replace(/_/g, ' ')}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Coolant Level (Visual) *</label>
              <select
                className="input-field"
                value={coolantLevelVisual}
                onChange={(e) => setCoolantLevelVisual(e.target.value)}
                required
              >
                <option value="">Select coolant level…</option>
                {COOLANT_LEVEL_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>{opt}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Radiator Cap Condition *</label>
              <select
                className="input-field"
                value={radiatorCapCondition}
                onChange={(e) => setRadiatorCapCondition(e.target.value)}
                required
              >
                <option value="">Select cap condition…</option>
                {RADIATOR_CAP_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>{opt}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Hose Leak Inspection *</label>
              <select
                className="input-field"
                value={hoseLeakInspection}
                onChange={(e) => setHoseLeakInspection(e.target.value)}
                required
              >
                <option value="">Select hose result…</option>
                {HOSE_LEAK_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>{opt}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Fan Belt Tension *</label>
              <select
                className="input-field"
                value={fanBeltTension}
                onChange={(e) => setFanBeltTension(e.target.value)}
                required
              >
                <option value="">Select belt condition…</option>
                {FAN_BELT_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>{opt}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Oil Color Check *</label>
              <select
                className="input-field"
                value={oilColorCheck}
                onChange={(e) => setOilColorCheck(e.target.value)}
                required
              >
                <option value="">Select oil color/texture…</option>
                {OIL_COLOR_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>{opt.replace(/_/g, ' ')}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Visible Leak Type *</label>
              <select
                className="input-field"
                value={visibleLeakInspection}
                onChange={(e) => setVisibleLeakInspection(e.target.value)}
                required
              >
                <option value="">Select leak observation…</option>
                {VISIBLE_LEAK_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>{opt}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Ambient Temp (°C) *</label>
              <input
                type="number"
                className="input-field"
                placeholder="e.g. 32"
                value={ambientTemp}
                onChange={(e) => setAmbientTemp(e.target.value)}
                min={-50}
                max={70}
                step="0.1"
                required
              />
            </div>
            <div>
              <label className="label">Battery Voltage *</label>
              <input
                type="number"
                className="input-field"
                placeholder="e.g. 24.2"
                value={batteryVoltage}
                onChange={(e) => setBatteryVoltage(e.target.value)}
                min={0}
                max={60}
                step="0.1"
                required
              />
            </div>
            <div>
              <label className="label">Engine Hours *</label>
              <input
                type="number"
                className="input-field"
                placeholder="e.g. 3200"
                value={engineHours}
                onChange={(e) => setEngineHours(e.target.value)}
                min={0}
                max={200000}
                step="1"
                required
              />
            </div>
            <div>
              <label className="label">RPM At Fault *</label>
              <input
                type="number"
                className="input-field"
                placeholder="e.g. 1800"
                value={rpmAtFault}
                onChange={(e) => setRpmAtFault(e.target.value)}
                min={0}
                max={5000}
                step="1"
                required
              />
            </div>
            <div className="sm:col-span-2">
              <label className="label">Engine Load (%) *</label>
              <input
                type="number"
                className="input-field"
                placeholder="e.g. 78"
                value={loadPct}
                onChange={(e) => setLoadPct(e.target.value)}
                min={0}
                max={100}
                step="1"
                required
              />
            </div>
          </div>

          <div>
            <label className="label">Additional Notes *</label>
            <textarea
              className="input-field resize-none"
              rows={2}
              placeholder="Any other observations…"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              required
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
          disabled={submitting || !hasRequiredEvidence}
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
