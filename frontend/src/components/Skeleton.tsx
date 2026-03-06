import { Skeleton as ShadSkeleton } from '@/components/ui/skeleton'
import { Card, CardContent } from '@/components/ui/card'
import { cn } from '@/lib/utils'

interface SkeletonProps {
  className?: string
}

export function Skeleton({ className }: SkeletonProps) {
  return <ShadSkeleton className={cn('rounded-md', className)} aria-hidden="true" />
}

export function SkeletonText({ lines = 3, className }: { lines?: number; className?: string }) {
  return (
    <div className={cn('space-y-2', className)} aria-hidden="true">
      {Array.from({ length: lines }).map((_, i) => (
        <ShadSkeleton key={i} className={cn('h-3', i === lines - 1 ? 'w-3/4' : 'w-full')} />
      ))}
    </div>
  )
}

export function SkeletonCard({ className }: SkeletonProps) {
  return (
    <Card className={cn('p-4', className)} aria-hidden="true">
      <CardContent className="p-0 space-y-3">
        <div className="flex items-center justify-between">
          <ShadSkeleton className="h-3 w-20" />
          <ShadSkeleton className="h-5 w-16 rounded-full" />
        </div>
        <SkeletonText lines={2} />
        <div className="flex items-center justify-between">
          <ShadSkeleton className="h-3 w-24" />
          <ShadSkeleton className="h-5 w-14 rounded-full" />
        </div>
      </CardContent>
    </Card>
  )
}

export function SkeletonKPI({ count = 4 }: { count?: number }) {
  return (
    <div className={cn('grid gap-3', count <= 4 ? 'grid-cols-2 md:grid-cols-4' : 'grid-cols-2 lg:grid-cols-5')} aria-hidden="true">
      {Array.from({ length: count }).map((_, i) => (
        <Card key={i}>
          <CardContent className="p-4 text-center space-y-2">
            <ShadSkeleton className="h-8 w-12 mx-auto" />
            <ShadSkeleton className="h-3 w-16 mx-auto" />
          </CardContent>
        </Card>
      ))}
    </div>
  )
}

export function SkeletonTable({ rows = 5 }: { rows?: number }) {
  return (
    <div className="space-y-2" aria-hidden="true">
      <div className="flex gap-4 px-2">
        <ShadSkeleton className="h-3 w-20" />
        <ShadSkeleton className="h-3 w-32" />
        <ShadSkeleton className="h-3 w-16" />
        <ShadSkeleton className="h-3 w-24" />
      </div>
      {Array.from({ length: rows }).map((_, i) => (
        <Card key={i}>
          <CardContent className="flex items-center gap-4 p-3">
            <ShadSkeleton className="h-4 w-20" />
            <ShadSkeleton className="h-4 w-40 flex-1" />
            <ShadSkeleton className="h-5 w-14 rounded-full" />
            <ShadSkeleton className="h-4 w-20" />
          </CardContent>
        </Card>
      ))}
    </div>
  )
}

export function SkeletonDashboard() {
  return (
    <div className="space-y-5" aria-hidden="true">
      <SkeletonKPI count={4} />
      <SkeletonCard />
      <SkeletonCard />
      <SkeletonCard />
    </div>
  )
}
