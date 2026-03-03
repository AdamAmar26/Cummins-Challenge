import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import type { UserRole } from '../types'
import { Wrench, ShieldCheck } from 'lucide-react'

export default function Login() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [role, setRole] = useState<UserRole>('tech')

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return
    login(name.trim(), role)
    navigate(role === 'supervisor' ? '/supervisor' : '/field')
  }

  return (
    <div className="app-shell flex items-center justify-center p-6">
      <div className="w-full max-w-sm content-reveal">
        <div className="mb-8 text-center">
          <div className="mb-4 inline-flex h-16 w-16 items-center justify-center rounded-2xl border border-slate-200/80 bg-white/90 text-slate-700 shadow-[0_16px_28px_-20px_rgba(15,23,42,0.65)]">
            <Wrench size={30} />
          </div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-500">
            Cummins Field Intelligence
          </p>
          <h1 className="display-heading mt-2 text-3xl text-slate-800">Control Center</h1>
          <p className="mt-1 text-sm text-slate-500">AI-assisted field service workflow</p>
        </div>

        <form onSubmit={handleSubmit} className="card space-y-5 p-6">
          <div>
            <label className="label">Your Name</label>
            <input
              className="input-field"
              placeholder="e.g. J. Martinez"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              autoFocus
            />
          </div>

          <div>
            <label className="label">Role</label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setRole('tech')}
                className={`flex flex-col items-center gap-2 rounded-xl border p-4 transition ${
                  role === 'tech'
                    ? 'border-slate-600 bg-slate-50 text-slate-800'
                    : 'border-slate-200 text-slate-500 hover:border-slate-300'
                }`}
              >
                <Wrench size={24} />
                <span className="text-sm font-semibold">Field Tech</span>
              </button>
              <button
                type="button"
                onClick={() => setRole('supervisor')}
                className={`flex flex-col items-center gap-2 rounded-xl border p-4 transition ${
                  role === 'supervisor'
                    ? 'border-slate-600 bg-slate-50 text-slate-800'
                    : 'border-slate-200 text-slate-500 hover:border-slate-300'
                }`}
              >
                <ShieldCheck size={24} />
                <span className="text-sm font-semibold">Supervisor</span>
              </button>
            </div>
          </div>

          <button type="submit" className="btn-primary w-full">
            Enter as {role === 'supervisor' ? 'Supervisor' : 'Field Tech'}
          </button>
        </form>

        <p className="mt-4 text-center text-xs text-slate-500">
          Demo only — no real Cummins systems connected
        </p>
      </div>
    </div>
  )
}
