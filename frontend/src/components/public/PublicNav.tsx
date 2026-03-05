import { useState, useEffect } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { Menu, X, ArrowRight } from 'lucide-react'
import { cn } from '@/lib/utils'

const NAV_LINKS = [
  { to: '/', label: 'Home' },
  { to: '/about', label: 'About' },
  { to: '/services', label: 'Services' },
  { to: '/projects', label: 'Projects' },
  { to: '/contact', label: 'Contact' },
]

export function PublicNav() {
  const [scrolled, setScrolled] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const location = useLocation()

  useEffect(() => {
    const handler = () => setScrolled(window.scrollY > 20)
    window.addEventListener('scroll', handler, { passive: true })
    return () => window.removeEventListener('scroll', handler)
  }, [])

  useEffect(() => { setMobileOpen(false) }, [location.pathname])

  return (
    <>
      <header
        className={cn(
          'fixed top-0 left-0 right-0 z-50 transition-all duration-500',
          scrolled
            ? 'bg-background/90 backdrop-blur-xl border-b border-border shadow-sm'
            : 'bg-transparent'
        )}
      >
        <div className="max-w-7xl mx-auto flex items-center justify-between h-20 px-6 lg:px-10">
          {/* Logo */}
          <Link to="/" className="flex items-center gap-3 group" aria-label="CumminsTech AI Home">
            <div className="w-9 h-9 bg-primary rounded-sm flex items-center justify-center transition-transform group-hover:scale-105">
              <span className="text-primary-foreground font-black text-lg leading-none">C</span>
            </div>
            <div className="flex flex-col">
              <span className={cn(
                'text-lg font-bold tracking-tight leading-none transition-colors',
                scrolled ? 'text-foreground' : 'text-white'
              )}>
                CumminsTech
              </span>
              <span className={cn(
                'text-[10px] font-medium uppercase tracking-[0.2em] leading-none mt-0.5 transition-colors',
                scrolled ? 'text-muted-foreground' : 'text-white/60'
              )}>
                AI Service Platform
              </span>
            </div>
          </Link>

          {/* Desktop nav */}
          <nav className="hidden lg:flex items-center gap-1" aria-label="Main navigation">
            {NAV_LINKS.map(({ to, label }) => (
              <NavLink
                key={to}
                to={to}
                end={to === '/'}
                className={({ isActive }) => cn(
                  'relative px-4 py-2 text-sm font-medium transition-colors rounded-md',
                  isActive
                    ? (scrolled ? 'text-foreground' : 'text-white')
                    : (scrolled ? 'text-muted-foreground hover:text-foreground' : 'text-white/70 hover:text-white')
                )}
              >
                {({ isActive }) => (
                  <>
                    {label}
                    {isActive && (
                      <motion.div
                        layoutId="nav-indicator"
                        className="absolute bottom-0 left-4 right-4 h-0.5 bg-primary rounded-full"
                        transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                      />
                    )}
                  </>
                )}
              </NavLink>
            ))}
          </nav>

          {/* CTA + mobile toggle */}
          <div className="flex items-center gap-3">
            <Link
              to="/login"
              className={cn(
                'hidden lg:inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-md transition-all',
                'bg-primary text-primary-foreground hover:bg-primary/90 hover:shadow-lg hover:shadow-primary/25'
              )}
            >
              Launch App
              <ArrowRight className="h-4 w-4" />
            </Link>
            <button
              onClick={() => setMobileOpen(!mobileOpen)}
              className={cn(
                'lg:hidden p-2 rounded-md transition-colors',
                scrolled ? 'text-foreground hover:bg-muted' : 'text-white hover:bg-white/10'
              )}
              aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={mobileOpen}
            >
              {mobileOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
            </button>
          </div>
        </div>
      </header>

      {/* Mobile menu */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-40 bg-background pt-20"
          >
            <nav className="flex flex-col items-center gap-2 p-8" aria-label="Mobile navigation">
              {NAV_LINKS.map(({ to, label }) => (
                <NavLink
                  key={to}
                  to={to}
                  end={to === '/'}
                  className={({ isActive }) => cn(
                    'w-full text-center py-4 text-xl font-semibold rounded-lg transition-colors',
                    isActive ? 'text-primary bg-primary/5' : 'text-foreground hover:bg-muted'
                  )}
                >
                  {label}
                </NavLink>
              ))}
              <Link
                to="/login"
                className="w-full text-center py-4 mt-4 text-lg font-semibold rounded-lg bg-primary text-primary-foreground"
              >
                Launch App
              </Link>
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}
