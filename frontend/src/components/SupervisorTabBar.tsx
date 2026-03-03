import { LayoutDashboard, ListChecks, FileText, Activity } from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'

const TABS = [
  { to: '/supervisor', label: 'Overview', icon: LayoutDashboard },
  { to: '/supervisor/escalations', label: 'Approvals', icon: ListChecks },
  { to: '/supervisor/audit', label: 'Audit', icon: FileText },
  { to: '/supervisor/live', label: 'Live', icon: Activity },
]

function isActive(pathname: string, to: string): boolean {
  return pathname === to || (to !== '/supervisor' && pathname.startsWith(to))
}

export function SupervisorTabBar() {
  const location = useLocation()

  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-40 mx-auto flex w-full max-w-xl border border-slate-200/80 bg-white/95 px-2 pb-[calc(env(safe-area-inset-bottom,0px)+8px)] pt-2 shadow-[0_-10px_24px_-20px_rgba(15,23,42,0.7)] backdrop-blur"
      aria-label="Supervisor navigation"
    >
      {TABS.map((tab) => {
        const Icon = tab.icon
        const active = isActive(location.pathname, tab.to)
        return (
          <Link
            key={tab.to}
            to={tab.to}
            className={`flex min-h-11 flex-1 flex-col items-center justify-center rounded-xl px-1 py-1 text-[11px] font-semibold transition ${
              active
                ? 'bg-slate-100 text-slate-800'
                : 'text-slate-500 hover:bg-slate-50 hover:text-slate-700'
            }`}
            aria-current={active ? 'page' : undefined}
          >
            <Icon size={16} />
            <span>{tab.label}</span>
          </Link>
        )
      })}
    </nav>
  )
}
