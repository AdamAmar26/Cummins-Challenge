/**
 * Centralized mock data for demo features.
 * Tweak these values for different demo scenarios.
 */

export const MOCK_CSAT = 4.2
export const MOCK_UTILIZATION_PCT = 85
export const MOCK_COST_SAVINGS_USD = 2340
export const MOCK_PREDICTIVE_ALERTS = 3
export const MOCK_MTTR_HOURS = 4.2

export const MOCK_TECH_LEADERBOARD = {
  submitted: [
    { tech_name: 'Morgan Chen', count: 12 },
    { tech_name: 'Alex Rivera', count: 9 },
    { tech_name: 'Jordan Kim', count: 7 },
    { tech_name: 'Sam Taylor', count: 5 },
    { tech_name: 'Casey Lee', count: 4 },
  ],
  resolved: [
    { tech_name: 'Morgan Chen', count: 10 },
    { tech_name: 'Alex Rivera', count: 8 },
    { tech_name: 'Jordan Kim', count: 6 },
    { tech_name: 'Sam Taylor', count: 4 },
    { tech_name: 'Casey Lee', count: 3 },
  ],
}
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

/** Mock inventory: part_number -> stock status. Maps to parts_catalog.json part numbers. */
export const MOCK_INVENTORY: Record<string, { qty: number; status: 'in_stock' | 'low_stock' | 'out_of_stock'; location?: string }> = {
  '4910717': { qty: 4, status: 'in_stock', location: 'Main Depot' },
  '4088776': { qty: 2, status: 'low_stock', location: 'Main Depot' },
  '3682725': { qty: 0, status: 'out_of_stock', location: 'Order 2–3 days' },
  '4088671': { qty: 1, status: 'low_stock', location: 'Remote Site B' },
  '3977426': { qty: 1, status: 'low_stock', location: 'Remote Site B' },
  '3408526': { qty: 12, status: 'in_stock', location: 'Main Depot' },
  '3034572': { qty: 8, status: 'in_stock', location: 'Main Depot' },
  '3928174': { qty: 3, status: 'in_stock', location: 'Main Depot' },
  '4089112': { qty: 0, status: 'out_of_stock', location: 'Order 1–2 days' },
  '3698081': { qty: 2, status: 'low_stock', location: 'Main Depot' },
  '4089122': { qty: 0, status: 'out_of_stock', location: 'Order 5–7 days' },
  '3967251': { qty: 6, status: 'in_stock', location: 'Main Depot' },
  '4921487': { qty: 5, status: 'in_stock', location: 'Main Depot' },
  '4089113': { qty: 0, status: 'out_of_stock', location: 'Order 3–5 days' },
  '4921513': { qty: 4, status: 'in_stock', location: 'Main Depot' },
  '4089114': { qty: 1, status: 'low_stock', location: 'Main Depot' },
}

export type PartInventoryStatus = { qty: number; status: 'in_stock' | 'low_stock' | 'out_of_stock'; location?: string }

export function getPartInventoryStatus(partNumber: string): PartInventoryStatus | null {
  return MOCK_INVENTORY[partNumber] ?? null
}

/** For Parts Availability card: part_number -> display name */
export const MOCK_INVENTORY_PART_NAMES: Record<string, string> = {
  '4910717': 'Thermostat Kit (ISX/X15)',
  '4088776': 'Thermostat Kit (alt)',
  '3682725': 'Water Pump Assembly (ISX)',
  '3977426': 'Radiator (Heavy Duty)',
  '3408526': 'Coolant Temp Sensor (ECT-1)',
  '3928174': 'Upper Radiator Hose',
  '4089112': 'Coolant Level Sensor',
  '3698081': 'Fan Clutch Assembly',
  '3967251': 'Oil Pressure Sensor',
  '4089113': 'Oil Pump Assembly (ISX)',
}
