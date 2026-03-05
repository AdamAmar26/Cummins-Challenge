import React from 'react'
import { cn } from '@/lib/utils'

interface PageContainerProps {
  children: React.ReactNode
  /** Adds bottom padding to clear the mobile bottom nav */
  hasBottomNav?: boolean
  className?: string
  as?: 'main' | 'div' | 'section'
}

export function PageContainer({
  children,
  hasBottomNav = false,
  className,
  as: Tag = 'main',
}: PageContainerProps) {
  return (
    <Tag
      className={cn(
        'flex-1 w-full max-w-screen-xl mx-auto px-4 py-6 md:px-6 lg:px-8',
        hasBottomNav && 'pb-20 md:pb-6',
        className
      )}
    >
      {children}
    </Tag>
  )
}
