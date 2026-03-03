import type { RiskLevel } from '../types'

const CONFIG: Record<RiskLevel, { label: string; classes: string }> = {
  low: {
    label: 'LOW RISK',
    classes: 'border border-emerald-300/70 bg-emerald-100/75 text-emerald-800',
  },
  medium: {
    label: 'MEDIUM RISK',
    classes: 'border border-amber-300/70 bg-amber-100/80 text-amber-800',
  },
  high: {
    label: 'HIGH RISK',
    classes: 'border border-rose-300/80 bg-rose-100/85 text-rose-800 font-bold',
  },
  unknown: {
    label: 'UNKNOWN RISK',
    classes: 'border border-slate-300/70 bg-slate-100/75 text-slate-700',
  },
}

interface Props {
  level: RiskLevel | string
  size?: 'sm' | 'md' | 'lg'
}

export function RiskBadge({ level, size = 'md' }: Props) {
  const cfg = CONFIG[(level as RiskLevel)] ?? CONFIG.unknown
  const sizeClass =
    size === 'sm' ? 'text-[11px] px-2 py-0.5' : size === 'lg' ? 'text-sm px-4 py-1.5' : 'text-xs px-3 py-1'

  return (
    <span className={`inline-flex items-center rounded-full font-semibold tracking-[0.06em] ${sizeClass} ${cfg.classes}`}>
      {cfg.label}
    </span>
  )
}
