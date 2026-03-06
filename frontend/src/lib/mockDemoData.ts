/**
 * Centralized mock data for demo features.
 * Tweak these values for different demo scenarios.
 */

export const MOCK_CSAT = 4.2
export const MOCK_UTILIZATION_PCT = 85
export const MOCK_COST_SAVINGS_USD = 2340
export const MOCK_PREDICTIVE_ALERTS = 3
export const MOCK_RESOLUTION_TREND = [12, 15, 8, 22, 18, 14, 20]
export const MOCK_CONNECTED_EQUIPMENT = 12
export const MOCK_SLA_COMPLIANCE_PCT = 94
export const MOCK_DOWNTIME_PREVENTED_USD = 1850

export const MOCK_ESCALATION_BY_LOCATION = [
  { name: 'Remote Site A', count: 5 },
  { name: 'Mine B', count: 3 },
  { name: 'Construction Zone C', count: 2 },
  { name: 'Logging Camp D', count: 2 },
  { name: 'Port Facility E', count: 1 },
]

export const MOCK_RISK_DISTRIBUTION = [
  { label: 'LOW', count: 45 },
  { label: 'MEDIUM', count: 35 },
  { label: 'HIGH', count: 20 },
]

export const MOCK_PREDICTIVE_ALERTS_LIST = [
  { equipment: 'X-7821', message: 'Coolant pump wear likely in 5 days' },
  { equipment: 'B-4412', message: 'Turbo inspection recommended' },
  { equipment: 'C-9901', message: 'Recurring fault pattern detected' },
]

export const MOCK_AI_SUMMARY =
  'This week: 18% fewer escalations vs last week. Top issue: coolant temperature. MTTR improved by 12%.'

export const MOCK_FLEET_ALARMS_BY_LOCATION = [
  { location: 'Mine Alpha', count: 2 },
  { location: 'Remote Site B', count: 1 },
]

export const MOCK_EQUIPMENT_HEALTH = [
  { id: 'X-7821', health: 72, status: 'amber' as const },
  { id: 'B-4412', health: 88, status: 'green' as const },
  { id: 'C-9901', health: 45, status: 'red' as const },
  { id: 'D-1122', health: 91, status: 'green' as const },
]
