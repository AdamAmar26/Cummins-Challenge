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
    <div className="min-h-screen bg-[#0f172a] flex flex-col items-center justify-center p-6">
      <div className="w-full max-w-sm">
        {/* Logo / Brand */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-blue-600 mb-4">
            <Wrench size={32} className="text-white" />
          </div>
          <h1 className="text-2xl font-bold text-white">CumminsTech AI</h1>
          <p className="text-gray-400 text-sm mt-1">
            AI-assisted field service workflow
          </p>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="bg-white rounded-2xl p-6 shadow-xl space-y-5">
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
                className={`flex flex-col items-center gap-2 rounded-xl border-2 p-4 transition ${
                  role === 'tech'
                    ? 'border-blue-600 bg-blue-50 text-blue-700'
                    : 'border-gray-200 text-gray-500 hover:border-gray-300'
                }`}
              >
                <Wrench size={24} />
                <span className="text-sm font-semibold">Field Tech</span>
              </button>
              <button
                type="button"
                onClick={() => setRole('supervisor')}
                className={`flex flex-col items-center gap-2 rounded-xl border-2 p-4 transition ${
                  role === 'supervisor'
                    ? 'border-blue-600 bg-blue-50 text-blue-700'
                    : 'border-gray-200 text-gray-500 hover:border-gray-300'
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

        <p className="text-center text-gray-600 text-xs mt-4">
          Demo only — no real Cummins systems connected
        </p>
      </div>
    </div>
  )
}
