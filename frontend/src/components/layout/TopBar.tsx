import React, { useEffect, useState } from 'react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { LogOut, Bell, Moon, Sun, Wifi, WifiOff } from 'lucide-react'
import { CumminsLogo } from '@/components/brand/CumminsLogo'

interface TopBarProps {
  variant?: 'field' | 'supervisor'
  userName?: string
  userInitials?: string
  onLogout?: () => void
  onThemeToggle?: () => void
  isDarkMode?: boolean
  isOnline?: boolean
  pendingSync?: number
  notificationCount?: number
  className?: string
}

export function TopBar({
  variant = 'field',
  userName = 'User',
  userInitials,
  onLogout,
  onThemeToggle,
  isDarkMode = false,
  isOnline = true,
  pendingSync = 0,
  notificationCount = 0,
  className,
}: TopBarProps) {
  const initials = userInitials ?? userName.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2)
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 2)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  return (
    <header
      className={cn(
        'sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 transition-shadow duration-200',
        scrolled ? 'border-border shadow-sm' : 'border-transparent',
        className
      )}
      role="banner"
    >
      <div className="flex h-14 items-center gap-3 px-4 md:px-6">
        <div className="flex items-center gap-3 flex-shrink-0">
          <CumminsLogo variant={isDarkMode ? 'light' : 'dark'} height={28} />
          <Separator orientation="vertical" className="h-5 hidden sm:block" />
          <span className="text-sm font-semibold text-foreground hidden sm:block">
            {variant === 'supervisor' ? 'Supervisor Portal' : 'Field Service'}
          </span>
        </div>

        <div className="flex-1" />

        <div className="flex items-center gap-1.5 text-xs text-muted-foreground" aria-live="polite" aria-atomic="true">
          {isOnline ? (
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
            </span>
          ) : (
            <WifiOff className="h-3.5 w-3.5 text-destructive" aria-hidden="true" />
          )}
          <span className="hidden sm:inline">
            {!isOnline ? 'Offline' : pendingSync > 0 ? `${pendingSync} pending` : 'Online'}
          </span>
        </div>

        {variant === 'supervisor' && (
          <Button
            variant="ghost"
            size="icon"
            className="relative h-8 w-8 cursor-pointer"
            aria-label={`Notifications${notificationCount > 0 ? `, ${notificationCount} unread` : ''}`}
          >
            <Bell className="h-4 w-4" aria-hidden="true" />
            {notificationCount > 0 && (
              <span
                className="absolute -top-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-destructive text-[10px] font-bold text-destructive-foreground animate-pulse"
                aria-hidden="true"
              >
                {notificationCount > 9 ? '9+' : notificationCount}
              </span>
            )}
          </Button>
        )}

        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8 cursor-pointer"
          onClick={onThemeToggle}
          aria-label={isDarkMode ? 'Switch to light mode' : 'Switch to dark mode'}
        >
          {isDarkMode ? (
            <Sun className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Moon className="h-4 w-4" aria-hidden="true" />
          )}
        </Button>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              className="relative h-8 w-8 rounded-full cursor-pointer"
              aria-label={`User menu for ${userName}`}
            >
              <Avatar className="h-8 w-8">
                <AvatarFallback className="bg-primary text-primary-foreground text-xs font-bold">
                  {initials}
                </AvatarFallback>
              </Avatar>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent className="w-52" align="end" forceMount>
            <DropdownMenuLabel>
              <div className="flex flex-col gap-0.5">
                <span className="text-sm font-medium">{userName}</span>
                <span className="text-xs text-muted-foreground capitalize">{variant === 'supervisor' ? 'Supervisor' : 'Field Tech'}</span>
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={onLogout} className="text-destructive focus:text-destructive cursor-pointer">
              <LogOut className="mr-2 h-4 w-4" aria-hidden="true" />
              Sign out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  )
}
