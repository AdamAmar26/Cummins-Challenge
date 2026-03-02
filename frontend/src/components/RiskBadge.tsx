import type { RiskLevel } from '../types'

const CONFIG: Record<RiskLevel, { label: string; classes: string }> = {
  low: {
    label: 'LOW RISK',
    classes: 'bg-green-100 text-green-800 border border-green-300',
  },
  medium: {
    label: 'MEDIUM RISK',
    classes: 'bg-amber-100 text-amber-800 border border-amber-300',
  },
  high: {
    label: 'HIGH RISK',
    classes: 'bg-red-100 text-red-800 border border-red-300 font-bold',
  },
}

interface Props {
  level: RiskLevel | string
  size?: 'sm' | 'md' | 'lg'
}

export function RiskBadge({ level, size = 'md' }: Props) {
  const cfg = CONFIG[(level as RiskLevel)] ?? CONFIG.medium
  const sizeClass =
    size === 'sm' ? 'text-xs px-2 py-0.5' : size === 'lg' ? 'text-base px-4 py-1.5' : 'text-sm px-3 py-1'

  return (
    <span className={`inline-flex items-center rounded-full ${sizeClass} ${cfg.classes}`}>
      {cfg.label}
    </span>
  )
}
