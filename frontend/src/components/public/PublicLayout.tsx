import { Outlet } from 'react-router-dom'
import { PublicNav } from './PublicNav'
import { PublicFooter } from './PublicFooter'
import { useScrollToTop } from '@/hooks/useScrollToTop'

export function PublicLayout() {
  useScrollToTop()
  return (
    <div className="min-h-screen bg-background text-foreground">
      <PublicNav />
      <main>
        <Outlet />
      </main>
      <PublicFooter />
    </div>
  )
}
