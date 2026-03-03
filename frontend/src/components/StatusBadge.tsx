import type { TicketStatus } from '../types'

const CONFIG: Record<string, { label: string; classes: string }> = {
  DRAFT: { label: 'Draft', classes: 'border border-slate-300/70 bg-slate-100/75 text-slate-700' },
  COLLECTING_EVIDENCE: { label: 'Collecting Evidence', classes: 'border border-sky-300/70 bg-sky-100/80 text-sky-800' },
  TRIAGING: { label: 'AI Triaging…', classes: 'border border-indigo-300/70 bg-indigo-100/80 text-indigo-800' },
  PENDING_APPROVAL: { label: 'Pending Approval', classes: 'border border-amber-300/70 bg-amber-100/85 text-amber-800 font-semibold' },
  APPROVED: { label: 'Approved', classes: 'border border-emerald-300/70 bg-emerald-100/80 text-emerald-800' },
  IN_PROGRESS: { label: 'In Progress', classes: 'border border-cyan-300/70 bg-cyan-100/80 text-cyan-800' },
  RESOLVED: { label: 'Resolved', classes: 'border border-slate-300/70 bg-slate-100/75 text-slate-500 line-through' },
}

interface Props {
  status: TicketStatus | string
}

export function StatusBadge({ status }: Props) {
  const cfg = CONFIG[status] ?? { label: status, classes: 'border border-slate-300/70 bg-slate-100/75 text-slate-700' }
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold tracking-[0.03em] ${cfg.classes}`}>
      {cfg.label}
    </span>
  )
}
