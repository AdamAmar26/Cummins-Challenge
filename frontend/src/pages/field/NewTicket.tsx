import { useState, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronLeft, ChevronDown, Zap, Plus, Trash2, AlertCircle, WifiOff, RefreshCw, Camera, X, Sparkles, Loader2, CheckCircle2 } from 'lucide-react'
import { analyzeImage, type ImageAnalysisResult } from '../../services/api'
import { useAuth } from '../../context/AuthContext'
import { useOnlineStatus } from '../../hooks/useOnlineStatus'
import { createTicket, startWorkflow } from '../../services/dataService'
import { enqueue } from '../../services/syncQueue'
import { db } from '../../services/offlineDb'
import { AppShell } from '@/components/layout/AppShell'
import { PageContainer } from '@/components/layout/PageContainer'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Checkbox } from '@/components/ui/checkbox'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription,
} from '@/components/ui/dialog'
import { Separator } from '@/components/ui/separator'
import { cn } from '@/lib/utils'

function uuidv4(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0
    const v = c === 'x' ? r : (r & 0x3) | 0x8
    return v.toString(16)
  })
}

const LOCATIONS = [
  'Remote construction site', 'Agricultural field site', 'Mining operation',
  'Highway roadside', 'Logging site', 'Quarry operation', 'Desert construction site', 'Offshore support dock',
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

const SELECT_OPTIONS = {
  oilLevel: ['normal', 'low', 'critically_low'],
  coolantLevel: ['low', 'normal', 'high'],
  radiatorCap: ['normal', 'loose', 'damaged'],
  hoseLeak: ['none', 'minor', 'major'],
  fanBelt: ['normal', 'loose', 'tight', 'frayed'],
  oilColor: ['normal_dark', 'milky', 'foamy'],
  visibleLeak: ['none', 'coolant', 'oil', 'mixed'],
}

const DEMO_SCENARIOS = [
  { id: 'overheating_critical', title: 'Critical Engine Overheating', description: 'High coolant temperature with visible steam', data: { issueText: 'Engine temperature gauge in red zone. Steam visible from under hood.', location: 'Remote construction site', priority: 'high', faultCodes: ['151', '195'], coolantTemp: '113', oilTemp: '126', oilLevel: 'normal', coolantLevelVisual: 'low', radiatorCapCondition: 'normal', hoseLeakInspection: 'none', fanBeltTension: 'normal', oilColorCheck: 'normal_dark', visibleLeakInspection: 'none', ambientTemp: '31', batteryVoltage: '24.2', engineHours: '3200', rpmAtFault: '800', loadPct: '78', notes: 'Engine overheating with steam emission' } },
  { id: 'low_oil_critical', title: 'Critical Low Oil Pressure', description: 'Oil pressure critically low with audible engine noise', data: { issueText: 'Low oil pressure warning light flashing. Engine tapping noise.', location: 'Mining operation', priority: 'high', faultCodes: ['415', '143'], coolantTemp: '83', oilTemp: '95', oilLevel: 'critically_low', coolantLevelVisual: 'normal', radiatorCapCondition: 'normal', hoseLeakInspection: 'none', fanBeltTension: 'normal', oilColorCheck: 'normal_dark', visibleLeakInspection: 'none', ambientTemp: '28', batteryVoltage: '24.5', engineHours: '2800', rpmAtFault: '1200', loadPct: '85', notes: 'Critically low oil pressure with tapping noise' } },
  { id: 'coolant_leak', title: 'Coolant Leak Detection', description: 'Visible coolant leak with temperature rise', data: { issueText: 'Coolant puddle under engine after overnight parking.', location: 'Highway roadside', priority: 'medium', faultCodes: [], coolantTemp: '102', oilTemp: '98', oilLevel: 'normal', coolantLevelVisual: 'low', radiatorCapCondition: 'normal', hoseLeakInspection: 'minor', fanBeltTension: 'normal', oilColorCheck: 'normal_dark', visibleLeakInspection: 'coolant', ambientTemp: '32', batteryVoltage: '24.0', engineHours: '5500', rpmAtFault: '800', loadPct: '45', notes: 'Visible green/orange coolant under engine' } },
  { id: 'electrical_fault', title: 'Electrical System Failure', description: 'Low battery voltage with multiple codes', data: { issueText: 'ECM fault light ON. Engine running erratically.', location: 'Remote construction site', priority: 'high', faultCodes: ['111', '227'], coolantTemp: '82', oilTemp: '88', oilLevel: 'normal', coolantLevelVisual: 'normal', radiatorCapCondition: 'normal', hoseLeakInspection: 'none', fanBeltTension: 'normal', oilColorCheck: 'normal_dark', visibleLeakInspection: 'none', ambientTemp: '30', batteryVoltage: '11.1', engineHours: '6200', rpmAtFault: '800', loadPct: '20', notes: 'Low battery voltage with ECM failure code' } },
  { id: 'preventive_maintenance', title: 'Preventive Maintenance', description: 'Scheduled service — should not escalate', data: { issueText: 'Scheduled 500-hour service due. Oil change needed.', location: 'Quarry operation', priority: 'low', faultCodes: [], coolantTemp: '84', oilTemp: '86', oilLevel: 'normal', coolantLevelVisual: 'normal', radiatorCapCondition: 'normal', hoseLeakInspection: 'none', fanBeltTension: 'normal', oilColorCheck: 'normal_dark', visibleLeakInspection: 'none', ambientTemp: '28', batteryVoltage: '24.0', engineHours: '4000', rpmAtFault: '800', loadPct: '30', notes: 'Routine maintenance window' } },
]

// ─── Sub-components ────────────────────────────────────────────────────────────

function IssueSection({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor="issue-text">Issue Description <span className="text-destructive">*</span></Label>
      <Textarea
        id="issue-text"
        rows={3}
        placeholder="Describe what's wrong with the engine…"
        value={value}
        onChange={e => onChange(e.target.value)}
        required
        aria-required="true"
        className="resize-none"
      />
    </div>
  )
}

function LocationPrioritySection({
  location, onLocation, priority, onPriority,
}: {
  location: string; onLocation: (v: string) => void
  priority: string; onPriority: (v: string) => void
}) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      <div className="space-y-1.5">
        <Label>Location Context <span className="text-destructive">*</span></Label>
        <Select value={location} onValueChange={onLocation}>
          <SelectTrigger aria-required="true">
            <SelectValue placeholder="Select location…" />
          </SelectTrigger>
          <SelectContent>
            {LOCATIONS.map(l => <SelectItem key={l} value={l}>{l}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      <fieldset className="space-y-1.5">
        <legend className="text-sm font-medium leading-none">Priority <span className="text-destructive">*</span></legend>
        <div className="grid grid-cols-3 gap-2">
          {(['low', 'medium', 'high'] as const).map(p => (
            <button
              key={p}
              type="button"
              onClick={() => onPriority(p)}
              aria-pressed={priority === p}
              className={cn(
                'rounded-md border py-2 text-xs font-semibold capitalize transition',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1',
                priority === p
                  ? p === 'high'
                    ? 'border-destructive bg-destructive/10 text-destructive'
                    : p === 'medium'
                    ? 'border-amber-400 bg-amber-50 text-amber-700 dark:border-amber-600 dark:bg-amber-950 dark:text-amber-300'
                    : 'border-emerald-400 bg-emerald-50 text-emerald-700 dark:border-emerald-600 dark:bg-emerald-950 dark:text-emerald-300'
                  : 'border-border text-muted-foreground hover:border-foreground/30 hover:text-foreground'
              )}
            >
              {p}
            </button>
          ))}
        </div>
      </fieldset>
    </div>
  )
}

function EvidenceSection({
  faultCodes, onToggleFault, customCode, onCustomCode, onAddCustom,
  coolantTemp, onCoolantTemp, oilTemp, onOilTemp,
  oilLevel, onOilLevel, coolantLevelVisual, onCoolantLevelVisual,
  radiatorCapCondition, onRadiatorCapCondition, hoseLeakInspection, onHoseLeakInspection,
  fanBeltTension, onFanBeltTension, oilColorCheck, onOilColorCheck,
  visibleLeakInspection, onVisibleLeakInspection,
  ambientTemp, onAmbientTemp, batteryVoltage, onBatteryVoltage,
  engineHours, onEngineHours, rpmAtFault, onRpmAtFault,
  loadPct, onLoadPct, notes, onNotes,
}: {
  faultCodes: string[]; onToggleFault: (c: string) => void
  customCode: string; onCustomCode: (v: string) => void; onAddCustom: () => void
  coolantTemp: string; onCoolantTemp: (v: string) => void
  oilTemp: string; onOilTemp: (v: string) => void
  oilLevel: string; onOilLevel: (v: string) => void
  coolantLevelVisual: string; onCoolantLevelVisual: (v: string) => void
  radiatorCapCondition: string; onRadiatorCapCondition: (v: string) => void
  hoseLeakInspection: string; onHoseLeakInspection: (v: string) => void
  fanBeltTension: string; onFanBeltTension: (v: string) => void
  oilColorCheck: string; onOilColorCheck: (v: string) => void
  visibleLeakInspection: string; onVisibleLeakInspection: (v: string) => void
  ambientTemp: string; onAmbientTemp: (v: string) => void
  batteryVoltage: string; onBatteryVoltage: (v: string) => void
  engineHours: string; onEngineHours: (v: string) => void
  rpmAtFault: string; onRpmAtFault: (v: string) => void
  loadPct: string; onLoadPct: (v: string) => void
  notes: string; onNotes: (v: string) => void
}) {
  const [sensorOpen, setSensorOpen] = useState(false)
  const [inspectionOpen, setInspectionOpen] = useState(false)
  const [operationalOpen, setOperationalOpen] = useState(false)

  const numField = (label: string, value: string, onChange: (v: string) => void, placeholder: string, min: number, max: number, step = '0.1', colSpan?: string) => (
    <div className={cn('space-y-1.5', colSpan)}>
      <Label className="text-xs">{label}</Label>
      <Input type="number" placeholder={placeholder} value={value} onChange={e => onChange(e.target.value)} min={min} max={max} step={step} />
    </div>
  )

  const selectField = (label: string, value: string, onChange: (v: string) => void, options: string[], placeholder: string) => (
    <div className="space-y-1.5">
      <Label className="text-xs">{label}</Label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger><SelectValue placeholder={placeholder} /></SelectTrigger>
        <SelectContent>
          {options.map(o => <SelectItem key={o} value={o}>{o.replace(/_/g, ' ')}</SelectItem>)}
        </SelectContent>
      </Select>
    </div>
  )

  const filledSensor = [coolantTemp, oilTemp].filter(Boolean).length
  const filledInspection = [oilLevel, coolantLevelVisual, radiatorCapCondition, hoseLeakInspection, fanBeltTension, oilColorCheck, visibleLeakInspection].filter(Boolean).length
  const filledOperational = [ambientTemp, batteryVoltage, engineHours, rpmAtFault, loadPct].filter(Boolean).length

  return (
    <div className="space-y-3">
      {/* Fault codes — always visible */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-semibold uppercase tracking-wide">Fault Codes (ECM)</CardTitle>
          <p className="text-xs text-muted-foreground">
            Select any active fault codes from the ECM readout.
          </p>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {COMMON_FAULT_CODES.map(({ code, label }) => (
              <div key={code} className="flex items-center gap-2">
                <Checkbox
                  id={`fault-${code}`}
                  checked={faultCodes.includes(code)}
                  onCheckedChange={() => onToggleFault(code)}
                />
                <Label htmlFor={`fault-${code}`} className="text-xs font-normal cursor-pointer">{label}</Label>
              </div>
            ))}
          </div>
          <div className="flex gap-2 mt-1">
            <Input
              placeholder="Custom code..."
              value={customCode}
              onChange={e => onCustomCode(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), onAddCustom())}
              className="flex-1 text-sm"
              aria-label="Add custom fault code"
            />
            <Button type="button" variant="outline" size="icon" onClick={onAddCustom} aria-label="Add fault code" className="cursor-pointer">
              <Plus className="h-4 w-4" />
            </Button>
          </div>
          {faultCodes.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {faultCodes.map(c => (
                <Badge key={c} variant="secondary" className="gap-1 text-xs">
                  {c}
                  <button
                    type="button"
                    onClick={() => onToggleFault(c)}
                    aria-label={`Remove fault code ${c}`}
                    className="ml-0.5 hover:text-destructive transition-colors cursor-pointer"
                  >
                    <Trash2 className="h-3 w-3" aria-hidden="true" />
                  </button>
                </Badge>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Sensor Readings — collapsible, optional */}
      <Card>
        <button
          type="button"
          className="w-full text-left px-6 py-4 flex items-center justify-between cursor-pointer hover:bg-muted/30 transition-colors rounded-t-lg"
          onClick={() => setSensorOpen(!sensorOpen)}
          aria-expanded={sensorOpen}
        >
          <div>
            <p className="text-sm font-semibold uppercase tracking-wide">Sensor Readings</p>
            <p className="text-xs text-muted-foreground mt-0.5">
              Optional &middot; {filledSensor}/2 filled &middot; Improves AI accuracy
            </p>
          </div>
          <ChevronDown className={cn('h-4 w-4 text-muted-foreground transition-transform', sensorOpen && 'rotate-180')} />
        </button>
        {sensorOpen && (
          <CardContent className="pt-0 pb-4">
            <Separator className="mb-4" />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {numField('Coolant Temp (°C)', coolantTemp, onCoolantTemp, 'e.g. 105', -40, 200)}
              {numField('Oil Temp (°C)', oilTemp, onOilTemp, 'e.g. 126', -40, 220)}
            </div>
          </CardContent>
        )}
      </Card>

      {/* Visual Inspection — collapsible, optional */}
      <Card>
        <button
          type="button"
          className="w-full text-left px-6 py-4 flex items-center justify-between cursor-pointer hover:bg-muted/30 transition-colors rounded-t-lg"
          onClick={() => setInspectionOpen(!inspectionOpen)}
          aria-expanded={inspectionOpen}
        >
          <div>
            <p className="text-sm font-semibold uppercase tracking-wide">Visual Inspection</p>
            <p className="text-xs text-muted-foreground mt-0.5">
              Optional &middot; {filledInspection}/7 filled &middot; Checks fluid levels, leaks, belts
            </p>
          </div>
          <ChevronDown className={cn('h-4 w-4 text-muted-foreground transition-transform', inspectionOpen && 'rotate-180')} />
        </button>
        {inspectionOpen && (
          <CardContent className="pt-0 pb-4">
            <Separator className="mb-4" />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {selectField('Oil Level', oilLevel, onOilLevel, SELECT_OPTIONS.oilLevel, 'Select...')}
              {selectField('Coolant Level (Visual)', coolantLevelVisual, onCoolantLevelVisual, SELECT_OPTIONS.coolantLevel, 'Select...')}
              {selectField('Radiator Cap Condition', radiatorCapCondition, onRadiatorCapCondition, SELECT_OPTIONS.radiatorCap, 'Select...')}
              {selectField('Hose Leak Inspection', hoseLeakInspection, onHoseLeakInspection, SELECT_OPTIONS.hoseLeak, 'Select...')}
              {selectField('Fan Belt Tension', fanBeltTension, onFanBeltTension, SELECT_OPTIONS.fanBelt, 'Select...')}
              {selectField('Oil Color Check', oilColorCheck, onOilColorCheck, SELECT_OPTIONS.oilColor, 'Select...')}
              {selectField('Visible Leak Type', visibleLeakInspection, onVisibleLeakInspection, SELECT_OPTIONS.visibleLeak, 'Select...')}
            </div>
          </CardContent>
        )}
      </Card>

      {/* Operational Data — collapsible, optional */}
      <Card>
        <button
          type="button"
          className="w-full text-left px-6 py-4 flex items-center justify-between cursor-pointer hover:bg-muted/30 transition-colors rounded-t-lg"
          onClick={() => setOperationalOpen(!operationalOpen)}
          aria-expanded={operationalOpen}
        >
          <div>
            <p className="text-sm font-semibold uppercase tracking-wide">Operational Data</p>
            <p className="text-xs text-muted-foreground mt-0.5">
              Optional &middot; {filledOperational}/5 filled &middot; Engine hours, RPM, voltage
            </p>
          </div>
          <ChevronDown className={cn('h-4 w-4 text-muted-foreground transition-transform', operationalOpen && 'rotate-180')} />
        </button>
        {operationalOpen && (
          <CardContent className="pt-0 pb-4">
            <Separator className="mb-4" />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {numField('Ambient Temp (°C)', ambientTemp, onAmbientTemp, 'e.g. 32', -50, 70)}
              {numField('Battery Voltage', batteryVoltage, onBatteryVoltage, 'e.g. 24.2', 0, 60)}
              {numField('Engine Hours', engineHours, onEngineHours, 'e.g. 3200', 0, 200000, '1')}
              {numField('RPM At Fault', rpmAtFault, onRpmAtFault, 'e.g. 1800', 0, 5000, '1')}
              <div className="space-y-1.5 sm:col-span-2">
                <Label className="text-xs">Engine Load (%)</Label>
                <Input type="number" placeholder="e.g. 78" value={loadPct} onChange={e => onLoadPct(e.target.value)} min={0} max={100} step="1" />
              </div>
            </div>
          </CardContent>
        )}
      </Card>

      {/* Notes — always visible, optional */}
      <Card>
        <CardContent className="pt-5">
          <div className="space-y-1.5">
            <Label htmlFor="tech-notes" className="text-sm font-semibold">Additional Notes</Label>
            <p className="text-xs text-muted-foreground mb-2">Optional observations, sounds, smells, or context for the AI.</p>
            <Textarea
              id="tech-notes"
              rows={2}
              placeholder="Any other observations..."
              value={notes}
              onChange={e => onNotes(e.target.value)}
              className="resize-none"
            />
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

// ─── Photo Evidence ────────────────────────────────────────────────────────────

function PhotoEvidenceSection({
  imagePreview,
  imageAnalysis,
  analyzingImage,
  onFileSelect,
  onClear,
  onAnalyze,
  onApply,
  issueContext,
}: {
  imagePreview: string | null
  imageAnalysis: ImageAnalysisResult | null
  analyzingImage: boolean
  onFileSelect: (file: File) => void
  onClear: () => void
  onAnalyze: () => void
  onApply: () => void
  issueContext: string
}) {
  const [open, setOpen] = useState(false)

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]
    if (f) onFileSelect(f)
    e.target.value = ''
  }

  const severityColor: Record<string, string> = {
    critical: 'border-destructive bg-destructive/10 text-destructive',
    high: 'border-destructive bg-destructive/10 text-destructive',
    medium: 'border-amber-400 bg-amber-50 text-amber-700 dark:border-amber-600 dark:bg-amber-950 dark:text-amber-300',
    low: 'border-emerald-400 bg-emerald-50 text-emerald-700 dark:border-emerald-600 dark:bg-emerald-950 dark:text-emerald-300',
  }

  return (
    <Card>
      <button
        type="button"
        className="w-full text-left px-6 py-4 flex items-center justify-between cursor-pointer hover:bg-muted/30 transition-colors rounded-t-lg"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
      >
        <div>
          <p className="text-sm font-semibold uppercase tracking-wide flex items-center gap-1.5">
            <Camera className="h-4 w-4" aria-hidden="true" />
            Photo Evidence
          </p>
          <p className="text-xs text-muted-foreground mt-0.5">
            Optional &middot; Upload a photo for AI analysis (gauge, error screen, engine bay)
          </p>
        </div>
        <ChevronDown className={cn('h-4 w-4 text-muted-foreground transition-transform', open && 'rotate-180')} />
      </button>

      {open && (
        <CardContent className="pt-0 pb-4">
          <Separator className="mb-4" />
          <div className="space-y-4">
            {!imagePreview ? (
              <div className="flex flex-col sm:flex-row gap-2">
                <label className="flex-1">
                  <input
                    type="file"
                    accept="image/*"
                    capture="environment"
                    onChange={handleFile}
                    className="hidden"
                  />
                  <div className="flex items-center justify-center gap-2 rounded-md border-2 border-dashed border-muted-foreground/30 hover:border-primary/50 p-6 cursor-pointer transition-colors text-sm text-muted-foreground hover:text-foreground">
                    <Camera className="h-5 w-5" aria-hidden="true" />
                    <span>Take Photo / Upload Image</span>
                  </div>
                </label>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="relative inline-block">
                  <img
                    src={imagePreview}
                    alt="Uploaded evidence"
                    className="rounded-md border max-h-48 object-contain"
                  />
                  <button
                    type="button"
                    onClick={onClear}
                    className="absolute -top-2 -right-2 rounded-full bg-destructive text-destructive-foreground h-6 w-6 flex items-center justify-center shadow-md hover:bg-destructive/90 transition-colors cursor-pointer"
                    aria-label="Remove photo"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>

                {!imageAnalysis && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={analyzingImage}
                    onClick={onAnalyze}
                    className="gap-1.5 cursor-pointer"
                  >
                    {analyzingImage ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        Analyzing…
                      </>
                    ) : (
                      <>
                        <Sparkles className="h-4 w-4" aria-hidden="true" />
                        Analyze with AI
                      </>
                    )}
                  </Button>
                )}

                {imageAnalysis && (
                  <div className="rounded-lg border bg-muted/30 p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">AI Analysis</p>
                      <div className="flex items-center gap-2">
                        {imageAnalysis.is_mock && (
                          <Badge variant="outline" className="text-[10px]">Simulated</Badge>
                        )}
                        <Badge
                          variant="outline"
                          className={cn('text-[10px] font-semibold uppercase', severityColor[imageAnalysis.severity_hint] ?? '')}
                        >
                          {imageAnalysis.severity_hint}
                        </Badge>
                      </div>
                    </div>

                    <p className="text-sm leading-relaxed">{imageAnalysis.description}</p>

                    {imageAnalysis.detected_codes.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        <span className="text-xs text-muted-foreground mr-1">Detected codes:</span>
                        {imageAnalysis.detected_codes.map(c => (
                          <Badge key={c} variant="secondary" className="text-xs">{c}</Badge>
                        ))}
                      </div>
                    )}

                    <Button
                      type="button"
                      size="sm"
                      onClick={onApply}
                      className="gap-1.5 cursor-pointer"
                    >
                      <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                      Apply to Ticket
                    </Button>
                  </div>
                )}
              </div>
            )}
          </div>
        </CardContent>
      )}
    </Card>
  )
}

// ─── Main Component ────────────────────────────────────────────────────────────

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
  const [submitStage, setSubmitStage] = useState<string | null>(null)
  const [slowSubmit, setSlowSubmit] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [showDemoModal, setShowDemoModal] = useState(false)

  // Photo Evidence state
  const [imageFile, setImageFile] = useState<File | null>(null)
  const [imagePreview, setImagePreview] = useState<string | null>(null)
  const [imageAnalysis, setImageAnalysis] = useState<ImageAnalysisResult | null>(null)
  const [analyzingImage, setAnalyzingImage] = useState(false)

  const toggleFaultCode = (code: string) => setFaultCodes(prev => prev.includes(code) ? prev.filter(c => c !== code) : [...prev, code])
  const addCustomCode = () => {
    const c = customCode.trim()
    if (c && !faultCodes.includes(c)) { setFaultCodes(prev => [...prev, c]); setCustomCode('') }
  }

  const handlePhotoSelect = useCallback((file: File) => {
    setImageFile(file)
    setImageAnalysis(null)
    // LLaVA only accepts PNG/JPEG/GIF — browsers may provide WebP or other formats.
    // Convert every image to JPEG via canvas so the vision model always gets a supported format.
    const img = new Image()
    img.onload = () => {
      const canvas = document.createElement('canvas')
      canvas.width = img.naturalWidth
      canvas.height = img.naturalHeight
      const ctx = canvas.getContext('2d')!
      ctx.drawImage(img, 0, 0)
      const jpegDataUrl = canvas.toDataURL('image/jpeg', 0.92)
      setImagePreview(jpegDataUrl)
      URL.revokeObjectURL(img.src)
    }
    img.onerror = () => {
      // Fallback: use raw data URL if canvas conversion fails
      const reader = new FileReader()
      reader.onload = () => setImagePreview(reader.result as string)
      reader.readAsDataURL(file)
    }
    img.src = URL.createObjectURL(file)
  }, [])

  const handlePhotoClear = useCallback(() => {
    setImageFile(null)
    setImagePreview(null)
    setImageAnalysis(null)
  }, [])

  const handlePhotoAnalyze = useCallback(async () => {
    if (!imagePreview) return
    setAnalyzingImage(true)
    try {
      // Strip the data-URL prefix regardless of MIME type (image/png, image/jpeg, application/octet-stream, etc.)
      const base64 = imagePreview.replace(/^data:[^;]+;base64,/, '')
      const result = await analyzeImage({ image_base64: base64, context: issueText })
      setImageAnalysis(result)
    } catch {
      setImageAnalysis({
        description: 'Could not reach the AI vision service. Make sure the backend is running at localhost:8000 with LLaVA model available (ollama pull llava).',
        detected_codes: [],
        severity_hint: 'medium',
        is_mock: true,
      })
    } finally {
      setAnalyzingImage(false)
    }
  }, [imagePreview, issueText])

  const handlePhotoApply = useCallback(() => {
    if (!imageAnalysis) return
    setIssueText(prev => {
      const separator = prev.trim() ? '\n\n--- AI Photo Analysis ---\n' : ''
      return prev + separator + imageAnalysis.description
    })
    for (const code of imageAnalysis.detected_codes) {
      if (!faultCodes.includes(code)) {
        setFaultCodes(prev => [...prev, code])
      }
    }
  }, [imageAnalysis, faultCodes])

  const loadDemoTicket = (scenarioId: string) => {
    const s = DEMO_SCENARIOS.find(d => d.id === scenarioId)
    if (!s) return
    const d = s.data
    setIssueText(d.issueText); setLocation(d.location); setPriority(d.priority)
    setFaultCodes(d.faultCodes); setCoolantTemp(d.coolantTemp); setOilTemp(d.oilTemp)
    setOilLevel(d.oilLevel); setCoolantLevelVisual(d.coolantLevelVisual); setRadiatorCapCondition(d.radiatorCapCondition)
    setHoseLeakInspection(d.hoseLeakInspection); setFanBeltTension(d.fanBeltTension); setOilColorCheck(d.oilColorCheck)
    setVisibleLeakInspection(d.visibleLeakInspection); setAmbientTemp(d.ambientTemp); setBatteryVoltage(d.batteryVoltage)
    setEngineHours(d.engineHours); setRpmAtFault(d.rpmAtFault); setLoadPct(d.loadPct); setNotes(d.notes)
    setShowDemoModal(false)
  }

  const buildEvidence = () => ({
    fault_codes: faultCodes, fault_codes_from_ecm: faultCodes,
    coolant_temp_c: parseFloat(coolantTemp), engine_coolant_temp_reading: parseFloat(coolantTemp),
    oil_temp_c: parseFloat(oilTemp), oil_level: oilLevel,
    coolant_level_visual: coolantLevelVisual, radiator_cap_condition: radiatorCapCondition,
    hose_leak_inspection: hoseLeakInspection, fan_belt_tension: fanBeltTension,
    oil_color_check: oilColorCheck, oil_level_and_colour: `${oilLevel}_${oilColorCheck}`,
    visible_leak_inspection: visibleLeakInspection, ambient_temp_c: parseFloat(ambientTemp),
    battery_voltage: parseFloat(batteryVoltage), engine_hours: parseFloat(engineHours),
    rpm_at_fault: parseFloat(rpmAtFault), load_pct: parseFloat(loadPct),
    technician_notes: notes.trim(),
  })

  const hasRequiredEvidence = Boolean(
    issueText.trim() && location && priority
  )

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    if (!hasRequiredEvidence) { setError('Complete all required fields before submitting.'); return }
    setSubmitting(true)
    setSlowSubmit(false)
    const slowTimer = setTimeout(() => setSlowSubmit(true), 8000)

    const ticket_id = uuidv4()
    const workflow_id = uuidv4()
    const evidence = buildEvidence()

    if (!isOnline) {
      await db.tickets.add({ ticket_id, workflow_id, issue_text: issueText, evidence, location_context: location || undefined, priority, status: 'DRAFT', assigned_tech: user?.name, offline_created: true, created_at: new Date().toISOString(), synced: false })
      await enqueue('create_ticket', { ticket_id, workflow_id, issue_text: issueText, evidence, location_context: location || undefined, priority, assigned_tech: user?.name, offline_created: true })
      setSubmitting(false)
      navigate('/field')
      return
    }

    try {
      setSubmitStage('Connecting to server…')
      await createTicket({ ticket_id, workflow_id, issue_text: issueText, evidence, location_context: location || undefined, priority, assigned_tech: user?.name, offline_created: false })
      setSubmitStage('Starting AI pipeline…')
      await startWorkflow({ workflow_id, ticket_id, issue_text: issueText, evidence, location_context: location || undefined })
      setSubmitting(false)
      setSubmitStage(null)
      setSlowSubmit(false)
      clearTimeout(slowTimer)
      navigate(`/field/ticket/${ticket_id}`)
      return
    } catch (err: unknown) {
      const axiosErr = err as { response?: { status?: number; data?: { error?: string } } }
      if (axiosErr?.response?.status === 503 && axiosErr?.response?.data?.error === 'LLM_UNAVAILABLE') {
        navigate(`/field/ticket/${ticket_id}/wait`, { state: { result: { evidence: null, triage: null, escalation: { escalation_required: true, reason_codes: ['LLM_UNAVAILABLE'], required_role: 'supervisor', approval_required_for_actions: [] }, status: 'PENDING_APPROVAL', next_action: 'AI service unavailable — awaiting supervisor manual review.' }, ticket_id } })
        return
      }
      // Save offline if backend is unreachable or request timed out
      await db.tickets.add({ ticket_id, workflow_id, issue_text: issueText, evidence, location_context: location || undefined, priority, status: 'DRAFT', assigned_tech: user?.name, offline_created: true, created_at: new Date().toISOString(), synced: false })
      await enqueue('create_ticket', { ticket_id, workflow_id, issue_text: issueText, evidence, location_context: location || undefined, priority, assigned_tech: user?.name, offline_created: true })
      const errWithFlags = err as Error & { isBackendOffline?: boolean; isTimeout?: boolean }
      const isOffline = errWithFlags?.isBackendOffline
      const isTimeout = errWithFlags?.isTimeout
      const isHostedApp = typeof window !== 'undefined' && !/^localhost$|^127\.0\.0\.1$/i.test(window.location.hostname)
      setError(
        isTimeout
          ? 'Request took too long — the backend may still be processing your ticket. Check the dashboard in a moment; ticket saved locally and will sync.'
          : isOffline
            ? isHostedApp
              ? 'Backend unreachable. When using the hosted app, run the backend locally (START_BACKEND.ps1) or use a shared backend. Ticket saved locally and will sync when the backend is available.'
              : 'Backend not responding. Verify http://localhost:8000/health in a browser. For local dev, VITE_BACKEND_URL should be empty in frontend/.env. Ticket saved locally.'
            : 'Backend error — ticket saved locally and will sync when connection is restored.'
      )
      setTimeout(() => navigate('/field'), 3000)
    } finally {
      clearTimeout(slowTimer)
      setSubmitting(false)
      setSubmitStage(null)
      setSlowSubmit(false)
    }
  }

  return (
    <AppShell>
      {/* Compact top header */}
      <header className="sticky top-0 z-50 border-b border-border bg-background/95 backdrop-blur">
        <div className="flex h-14 items-center gap-3 px-4">
          <Button variant="ghost" size="icon" onClick={() => navigate('/field')} aria-label="Back to dashboard" className="h-9 w-9">
            <ChevronLeft className="h-5 w-5" aria-hidden="true" />
          </Button>
          <h1 className="flex-1 text-base font-bold">New Service Ticket</h1>
          {!isOnline && (
            <Badge variant="outline" className="gap-1.5 border-amber-300 bg-amber-50 text-amber-700 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-300">
              <WifiOff className="h-3 w-3" aria-hidden="true" />
              Offline
            </Badge>
          )}
        </div>
      </header>

      <PageContainer as="div" className="space-y-5 animate-content-reveal">
        {!isOnline && (
          <Alert className="border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-200">
            <AlertDescription className="text-sm">
              Offline mode — ticket will be saved locally and synced when connectivity returns.
            </AlertDescription>
          </Alert>
        )}

        {/* Progress + Demo row */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex-1">
            <div className="flex items-center justify-between text-xs text-muted-foreground mb-1.5">
              <span className="font-medium">Ticket Completeness</span>
              <span className="tabular-nums">{Math.min(100, Math.round(((issueText.trim() ? 1 : 0) + (location ? 1 : 0) + (priority ? 1 : 0) + Math.min(faultCodes.length, 1) + (coolantTemp ? 0.5 : 0) + (oilTemp ? 0.5 : 0) + (oilLevel ? 0.3 : 0) + (coolantLevelVisual ? 0.3 : 0) + (engineHours ? 0.4 : 0) + (batteryVoltage ? 0.4 : 0) + (notes.trim() ? 0.5 : 0)) / 7 * 100))}%</span>
            </div>
            <div className="h-1.5 bg-muted rounded-full overflow-hidden">
              <div
                className="h-full bg-primary rounded-full transition-all duration-500 ease-out"
                style={{ width: `${Math.min(100, Math.round(((issueText.trim() ? 1 : 0) + (location ? 1 : 0) + (priority ? 1 : 0) + Math.min(faultCodes.length, 1) + (coolantTemp ? 0.5 : 0) + (oilTemp ? 0.5 : 0) + (oilLevel ? 0.3 : 0) + (coolantLevelVisual ? 0.3 : 0) + (engineHours ? 0.4 : 0) + (batteryVoltage ? 0.4 : 0) + (notes.trim() ? 0.5 : 0)) / 7 * 100))}%` }}
              />
            </div>
          </div>
          <Button type="button" variant="outline" size="sm" onClick={() => setShowDemoModal(true)} className="gap-1.5 flex-shrink-0 cursor-pointer">
            <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
            Demo
          </Button>
        </div>

        <form id="new-ticket-form" onSubmit={handleSubmit} className="space-y-5" aria-label="New service ticket form" noValidate>
          <IssueSection value={issueText} onChange={setIssueText} />
          <LocationPrioritySection location={location} onLocation={setLocation} priority={priority} onPriority={setPriority} />
          <EvidenceSection
            faultCodes={faultCodes} onToggleFault={toggleFaultCode}
            customCode={customCode} onCustomCode={setCustomCode} onAddCustom={addCustomCode}
            coolantTemp={coolantTemp} onCoolantTemp={setCoolantTemp}
            oilTemp={oilTemp} onOilTemp={setOilTemp}
            oilLevel={oilLevel} onOilLevel={setOilLevel}
            coolantLevelVisual={coolantLevelVisual} onCoolantLevelVisual={setCoolantLevelVisual}
            radiatorCapCondition={radiatorCapCondition} onRadiatorCapCondition={setRadiatorCapCondition}
            hoseLeakInspection={hoseLeakInspection} onHoseLeakInspection={setHoseLeakInspection}
            fanBeltTension={fanBeltTension} onFanBeltTension={setFanBeltTension}
            oilColorCheck={oilColorCheck} onOilColorCheck={setOilColorCheck}
            visibleLeakInspection={visibleLeakInspection} onVisibleLeakInspection={setVisibleLeakInspection}
            ambientTemp={ambientTemp} onAmbientTemp={setAmbientTemp}
            batteryVoltage={batteryVoltage} onBatteryVoltage={setBatteryVoltage}
            engineHours={engineHours} onEngineHours={setEngineHours}
            rpmAtFault={rpmAtFault} onRpmAtFault={setRpmAtFault}
            loadPct={loadPct} onLoadPct={setLoadPct}
            notes={notes} onNotes={setNotes}
          />

          <PhotoEvidenceSection
            imagePreview={imagePreview}
            imageAnalysis={imageAnalysis}
            analyzingImage={analyzingImage}
            onFileSelect={handlePhotoSelect}
            onClear={handlePhotoClear}
            onAnalyze={handlePhotoAnalyze}
            onApply={handlePhotoApply}
            issueContext={issueText}
          />

          {slowSubmit && !error && (
            <Alert className="border-sky-300 bg-sky-50 text-sky-900 dark:border-sky-700 dark:bg-sky-950 dark:text-sky-200">
              <AlertDescription className="flex items-center gap-2 text-sm">
                <RefreshCw className="h-4 w-4 animate-spin shrink-0" aria-hidden="true" />
                Backend is still processing… First request can take 30–60 seconds. Keep this page open.
              </AlertDescription>
            </Alert>
          )}
          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          <Button
            type="submit"
            disabled={submitting || !hasRequiredEvidence}
            className="w-full h-auto min-h-12 text-base font-semibold gap-2 flex-col py-3"
          >
            <div className="flex items-center gap-2">
              <Zap className={cn('h-5 w-5', submitting && 'animate-pulse')} aria-hidden="true" />
              {submitting
                ? 'Processing…'
                : isOnline ? 'Submit & Analyse with AI' : 'Save Offline'}
            </div>
            {submitStage && (
              <span className="text-xs font-normal opacity-80">{submitStage}</span>
            )}
          </Button>
        </form>
      </PageContainer>

      {/* Demo scenario picker dialog */}
      <Dialog open={showDemoModal} onOpenChange={setShowDemoModal}>
        <DialogContent className="max-w-lg max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Select Demo Scenario</DialogTitle>
            <DialogDescription>Choose a pre-filled ticket scenario to explore the AI workflow.</DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            {DEMO_SCENARIOS.map(scenario => (
              <button
                key={scenario.id}
                type="button"
                onClick={() => loadDemoTicket(scenario.id)}
                className={cn(
                  'w-full text-left p-3 rounded-md border transition-colors',
                  'hover:border-primary/40 hover:bg-primary/5',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1'
                )}
              >
                <div className="font-semibold text-sm">{scenario.title}</div>
                <div className="text-xs text-muted-foreground mt-0.5">{scenario.description}</div>
              </button>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </AppShell>
  )
}

