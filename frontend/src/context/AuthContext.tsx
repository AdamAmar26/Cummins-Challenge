import React, { createContext, useContext, useState } from 'react'
import type { User, UserRole } from '../types'

interface AuthContextValue {
  user: User | null
  login: (name: string, role: UserRole) => void
  logout: () => void
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(() => {
    const stored = localStorage.getItem('cummins_user')
    return stored ? JSON.parse(stored) : null
  })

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
  }

  return (
    <AuthContext.Provider value={{ user, login, logout }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
