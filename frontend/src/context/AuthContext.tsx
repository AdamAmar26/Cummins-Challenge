import React, { createContext, useContext, useState, useEffect } from 'react'
import type { User, UserRole } from '../types'
import { supabase, type SupabaseProfile } from '../lib/supabase'

interface AuthContextValue {
  user: User | null
  loading: boolean
  // Legacy mock auth (used when Supabase is not configured)
  login: (name: string, role: UserRole) => void
  logout: () => void
  // Supabase auth
  signUp: (email: string, password: string, name: string, role: UserRole) => Promise<{ error: string | null }>
  signIn: (email: string, password: string) => Promise<{ error: string | null }>
  signInWithMagicLink: (email: string) => Promise<{ error: string | null }>
  resetPassword: (email: string) => Promise<{ error: string | null }>
  signOut: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

const _url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const _key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined
const SUPABASE_CONFIGURED = Boolean(
  _url && _key &&
  !_url.includes('placeholder') &&
  !_url.startsWith('@') &&
  _url.startsWith('https://')
)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(() => {
    // Initialize from localStorage (mock auth OR Supabase cached user)
    const stored = localStorage.getItem('cummins_user')
    return stored ? (JSON.parse(stored) as User) : null
  })
  const [loading, setLoading] = useState(SUPABASE_CONFIGURED)

  useEffect(() => {
    if (!SUPABASE_CONFIGURED) return

    // Subscribe to Supabase auth state changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (session?.user) {
        // Fetch profile with a 8-second timeout so the app never gets stuck
        // if the Supabase REST API is slow to respond.
        try {
          const profilePromise = supabase
            .from('profiles')
            .select('id, full_name, role')
            .eq('id', session.user.id)
            .single<SupabaseProfile>()

          const timeoutPromise = new Promise<never>((_, reject) =>
            setTimeout(() => reject(new Error('profile fetch timeout')), 8000)
          )

          const { data: profile } = await Promise.race([profilePromise, timeoutPromise])

          if (profile) {
            const authUser: User = {
              id: profile.id,
              name: profile.full_name,
              role: profile.role as UserRole,
            }
            setUser(authUser)
            localStorage.setItem('cummins_user', JSON.stringify(authUser))
          }
        } catch {
          // Profile not yet created (race condition on signup) or timeout — use email as fallback
          const meta = session.user.user_metadata
          const fallback: User = {
            id: session.user.id,
            name: (meta?.full_name as string) ?? session.user.email ?? 'User',
            role: ((meta?.role as string) === 'supervisor' ? 'supervisor' : 'tech') as UserRole,
          }
          setUser(fallback)
        }
      } else if (event === 'SIGNED_OUT') {
        setUser(null)
        localStorage.removeItem('cummins_user')
      }
      setLoading(false)
    })

    return () => { subscription.unsubscribe() }
  }, [])

  // ─── Legacy mock auth ────────────────────────────────────────────────────────

  const login = (name: string, role: UserRole) => {
    const newUser: User = {
      id: `${role}-${name.replace(/\s+/g, '-').toLowerCase()}`,
      name,
      role,
    }
    localStorage.setItem('cummins_user', JSON.stringify(newUser))
    setUser(newUser)
  }

  const logout = () => {
    localStorage.removeItem('cummins_user')
    setUser(null)
    if (SUPABASE_CONFIGURED) {
      supabase.auth.signOut().catch(console.error)
    }
  }

  // ─── Supabase auth ───────────────────────────────────────────────────────────

  const signUp = async (email: string, password: string, name: string, role: UserRole) => {
    if (!SUPABASE_CONFIGURED) {
      login(name, role)
      return { error: null }
    }
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { full_name: name, name, role },
      },
    })
    return { error: error?.message ?? null }
  }

  const signIn = async (email: string, password: string) => {
    if (!SUPABASE_CONFIGURED) return { error: 'Supabase not configured — use demo login' }
    try {
      const authPromise = supabase.auth.signInWithPassword({ email, password })
      const timeoutPromise = new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('Connection timed out. Check your internet connection and try again.')), 15000)
      )
      const { error } = await Promise.race([authPromise, timeoutPromise])
      return { error: error?.message ?? null }
    } catch (e: unknown) {
      return { error: e instanceof Error ? e.message : 'Sign in failed. Please try again.' }
    }
  }

  const signInWithMagicLink = async (email: string) => {
    if (!SUPABASE_CONFIGURED) return { error: 'Supabase not configured' }
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: { emailRedirectTo: window.location.origin },
    })
    return { error: error?.message ?? null }
  }

  const resetPassword = async (email: string) => {
    if (!SUPABASE_CONFIGURED) return { error: 'Supabase not configured' }
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    })
    return { error: error?.message ?? null }
  }

  const signOut = async () => {
    if (SUPABASE_CONFIGURED) await supabase.auth.signOut()
    localStorage.removeItem('cummins_user')
    setUser(null)
  }

  return (
    <AuthContext.Provider value={{
      user, loading,
      login, logout,
      signUp, signIn, signInWithMagicLink, resetPassword, signOut,
    }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
