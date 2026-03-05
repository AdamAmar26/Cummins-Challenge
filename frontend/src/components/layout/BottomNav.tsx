import React from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { cn } from '@/lib/utils'
import {
  LayoutDashboard,
  ListOrdered,
  BarChart3,
  Activity,
} from 'lucide-react'

interface NavItem {
  to: string
  label: string
  icon: React.ComponentType<{ className?: string }>
  end?: boolean
}

const SUPERVISOR_NAV: NavItem[] = [
  { to: '/supervisor/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/supervisor/queue', label: 'Queue', icon: ListOrdered },
  { to: '/supervisor/audit', label: 'Audit Log', icon: BarChart3 },
  { to: '/supervisor/live-ops', label: 'Live Ops', icon: Activity },
]

interface BottomNavProps {
  items?: NavItem[]
  className?: string
}

export function BottomNav({ items = SUPERVISOR_NAV, className }: BottomNavProps) {
  const location = useLocation()

  return (
    <nav
      className={cn(
        'fixed bottom-0 left-0 right-0 z-40 border-t border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 md:hidden',
        className
      )}
      aria-label="Primary navigation"
    >
      <div className="flex h-14 items-stretch">
        {items.map(({ to, label, icon: Icon, end }) => {
          const isActive = end ? location.pathname === to : location.pathname.startsWith(to)
          return (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={cn(
                'flex flex-1 flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset',
                isActive
                  ? 'text-primary'
                  : 'text-muted-foreground hover:text-foreground'
              )}
              aria-current={isActive ? 'page' : undefined}
            >
              <Icon className={cn('h-5 w-5', isActive && 'stroke-[2.5]')} aria-hidden="true" />
              <span>{label}</span>
            </NavLink>
          )
        })}
      </div>
    </nav>
  )
}

export { SUPERVISOR_NAV }
