import type { TicketStatus } from '../types'

const CONFIG: Record<string, { label: string; classes: string }> = {
  DRAFT: { label: 'Draft', classes: 'bg-gray-100 text-gray-600' },
  COLLECTING_EVIDENCE: { label: 'Collecting Evidence', classes: 'bg-blue-100 text-blue-700' },
  TRIAGING: { label: 'AI Triaging…', classes: 'bg-purple-100 text-purple-700' },
  PENDING_APPROVAL: { label: 'Pending Approval', classes: 'bg-amber-100 text-amber-800 font-semibold' },
  APPROVED: { label: 'Approved', classes: 'bg-green-100 text-green-800' },
  IN_PROGRESS: { label: 'In Progress', classes: 'bg-cyan-100 text-cyan-800' },
  RESOLVED: { label: 'Resolved', classes: 'bg-gray-100 text-gray-500 line-through' },
}

interface Props {
  status: TicketStatus | string
}

export function StatusBadge({ status }: Props) {
  const cfg = CONFIG[status] ?? { label: status, classes: 'bg-gray-100 text-gray-600' }
  return (
    <span className={`inline-flex items-center rounded-full text-xs px-2.5 py-0.5 ${cfg.classes}`}>
      {cfg.label}
    </span>
  )
}
