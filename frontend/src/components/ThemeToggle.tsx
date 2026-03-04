import { Moon, Sun } from 'lucide-react'
import { useTheme } from '../hooks/useTheme'

export function ThemeToggle() {
  const { isDark, toggle } = useTheme()

  return (
    <button
      onClick={toggle}
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      className="rounded-lg p-1.5 text-slate-300 hover:text-white hover:bg-white/10 transition"
    >
      {isDark ? <Sun size={16} /> : <Moon size={16} />}
    </button>
  )
}
