import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import type { UserRole } from '../types'
import { Wrench, ShieldCheck, Mail, Lock, User, Zap, Activity, Shield, Cpu } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Separator } from '@/components/ui/separator'
import { CumminsLogo } from '@/components/brand/CumminsLogo'
import { cn } from '@/lib/utils'

const SUPABASE_CONFIGURED = Boolean(
  import.meta.env.VITE_SUPABASE_URL &&
  !import.meta.env.VITE_SUPABASE_URL?.includes('placeholder')
)

const FEATURES = [
  { icon: Cpu, label: '4-Agent AI Pipeline', desc: 'Automated triage & escalation' },
  { icon: Activity, label: 'Real-Time Monitoring', desc: 'Live workflow event tracking' },
  { icon: Shield, label: 'Supervisor Oversight', desc: 'Approval queue & audit trail' },
]

function RoleSelector({ value, onChange }: { value: UserRole; onChange: (v: UserRole) => void }) {
  return (
    <fieldset className="space-y-1.5">
      <legend className="text-sm font-medium leading-none">Role</legend>
      <div className="grid grid-cols-2 gap-3">
        {([
          { value: 'tech' as UserRole, label: 'Field Tech', Icon: Wrench, desc: 'Report & track issues' },
          { value: 'supervisor' as UserRole, label: 'Supervisor', Icon: ShieldCheck, desc: 'Approve & oversee' },
        ] as const).map(({ value: v, label, Icon, desc }) => (
          <button
            key={v}
            type="button"
            onClick={() => onChange(v)}
            aria-pressed={value === v}
            className={cn(
              'flex flex-col items-center gap-1.5 rounded-lg border p-4 text-sm font-medium transition-all cursor-pointer',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
              value === v
                ? 'border-primary bg-primary/5 text-primary shadow-sm'
                : 'border-border text-muted-foreground hover:border-foreground/30 hover:text-foreground hover:shadow-sm'
            )}
          >
            <Icon className="h-5 w-5" aria-hidden="true" />
            <span>{label}</span>
            <span className="text-[10px] font-normal text-muted-foreground">{desc}</span>
          </button>
        ))}
      </div>
    </fieldset>
  )
}

export default function Login() {
  const { login, signIn, signUp, signInWithMagicLink, resetPassword } = useAuth()
  const navigate = useNavigate()

  const [demoName, setDemoName] = useState('')
  const [demoRole, setDemoRole] = useState<UserRole>('tech')

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [signUpName, setSignUpName] = useState('')
  const [signUpRole, setSignUpRole] = useState<UserRole>('tech')

  const [error, setError] = useState('')
  const [info, setInfo] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [magicLinkSent, setMagicLinkSent] = useState(false)
  const [showReset, setShowReset] = useState(false)

  const handleDemoSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!demoName.trim()) { setError('Please enter your name.'); return }
    setError('')
    login(demoName.trim(), demoRole)
    navigate(demoRole === 'supervisor' ? '/supervisor' : '/field')
  }

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(''); setInfo('')
    if (!email.trim() || !password) { setError('Please enter email and password.'); return }
    setSubmitting(true)
    const { error: err } = await signIn(email.trim(), password)
    setSubmitting(false)
    if (err) { setError(err); return }
    setTimeout(() => navigate('/field'), 300)
  }

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(''); setInfo('')
    if (!email.trim() || !password || !signUpName.trim()) { setError('All fields are required.'); return }
    if (password.length < 8) { setError('Password must be at least 8 characters.'); return }
    setSubmitting(true)
    const { error: err } = await signUp(email.trim(), password, signUpName.trim(), signUpRole)
    setSubmitting(false)
    if (err) { setError(err); return }
    setInfo('Account created! Check your email to confirm, then sign in.')
  }

  const handleMagicLink = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(''); setInfo('')
    if (!email.trim()) { setError('Please enter your email.'); return }
    setSubmitting(true)
    const { error: err } = await signInWithMagicLink(email.trim())
    setSubmitting(false)
    if (err) { setError(err); return }
    setMagicLinkSent(true)
  }

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(''); setInfo('')
    if (!email.trim()) { setError('Please enter your email.'); return }
    setSubmitting(true)
    const { error: err } = await resetPassword(email.trim())
    setSubmitting(false)
    if (err) { setError(err); return }
    setInfo('Password reset email sent. Check your inbox.')
    setShowReset(false)
  }

  return (
    <div className="min-h-screen grid lg:grid-cols-2">
      {/* Left Panel — Brand hero (hidden on mobile) */}
      <div className="hidden lg:flex flex-col justify-between bg-slate-950 text-white p-10 relative overflow-hidden">
        <div className="absolute inset-0 bg-[url('/images/hero-engine.jpg')] bg-cover bg-center opacity-15" />
        <div className="absolute inset-0 bg-gradient-to-br from-slate-950 via-slate-950/95 to-slate-900/80" />

        <div className="relative z-10">
          <CumminsLogo variant="light" height={32} aria-label="Cummins" />
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-400 mt-2">
            Field Intelligence Platform
          </p>
        </div>

        <div className="relative z-10 space-y-6">
          <h1 className="text-3xl font-bold leading-tight tracking-tight">
            AI-Powered Service<br />
            <span className="text-sky-400">Decision Engine</span>
          </h1>
          <p className="text-sm text-slate-400 max-w-sm leading-relaxed">
            Four specialized AI agents analyze engine diagnostics in real time —
            from evidence collection through escalation — so field techs
            resolve issues faster and supervisors maintain full oversight.
          </p>

          <div className="space-y-3 pt-2">
            {FEATURES.map(({ icon: Icon, label, desc }) => (
              <div key={label} className="flex items-start gap-3">
                <div className="mt-0.5 rounded-md bg-sky-500/10 p-2">
                  <Icon className="h-4 w-4 text-sky-400" aria-hidden="true" />
                </div>
                <div>
                  <p className="text-sm font-semibold">{label}</p>
                  <p className="text-xs text-slate-500">{desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <p className="relative z-10 text-[11px] text-slate-600">
          Cummins Inc. &copy; {new Date().getFullYear()} &middot; Powering a more prosperous world
        </p>
      </div>

      {/* Right Panel — Auth form */}
      <div className="flex items-center justify-center p-6 sm:p-10 bg-background">
        <div className="w-full max-w-[420px] animate-content-reveal">
          {/* Mobile-only logo */}
          <div className="mb-8 flex flex-col items-center gap-2 lg:hidden">
            <CumminsLogo variant="dark" height={32} aria-label="Cummins" />
            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
              Field Intelligence Platform
            </p>
          </div>

          {SUPABASE_CONFIGURED ? (
            <Tabs defaultValue="signin">
              <TabsList className="grid w-full grid-cols-2 mb-5">
                <TabsTrigger value="signin">Sign In</TabsTrigger>
                <TabsTrigger value="signup">Create Account</TabsTrigger>
              </TabsList>

              <TabsContent value="signin">
                <Card className="shadow-lg border-border/50">
                  <CardHeader className="text-center pb-4">
                    <CardTitle className="text-2xl font-bold tracking-tight">Welcome Back</CardTitle>
                    <CardDescription>Sign in to your Cummins account</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {error && (
                      <Alert variant="destructive">
                        <AlertDescription>{error}</AlertDescription>
                      </Alert>
                    )}
                    {info && (
                      <Alert>
                        <AlertDescription>{info}</AlertDescription>
                      </Alert>
                    )}
                    {magicLinkSent ? (
                      <div className="text-center space-y-3 py-6">
                        <div className="mx-auto w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center">
                          <Mail className="h-6 w-6 text-primary" aria-hidden="true" />
                        </div>
                        <p className="font-semibold">Check your email</p>
                        <p className="text-sm text-muted-foreground">We sent a sign-in link to <strong>{email}</strong></p>
                        <Button variant="outline" onClick={() => setMagicLinkSent(false)} className="w-full">Back</Button>
                      </div>
                    ) : showReset ? (
                      <form onSubmit={handleResetPassword} className="space-y-4">
                        <div className="space-y-1.5">
                          <Label htmlFor="reset-email">Email</Label>
                          <Input id="reset-email" type="email" placeholder="you@cummins.com" value={email} onChange={e => setEmail(e.target.value)} autoComplete="email" required />
                        </div>
                        <Button type="submit" disabled={submitting} className="w-full">{submitting ? 'Sending...' : 'Send Reset Email'}</Button>
                        <Button type="button" variant="ghost" onClick={() => setShowReset(false)} className="w-full">Back to sign in</Button>
                      </form>
                    ) : (
                      <form onSubmit={handleSignIn} className="space-y-4" noValidate>
                        <div className="space-y-1.5">
                          <Label htmlFor="signin-email">Email</Label>
                          <div className="relative">
                            <Mail className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" aria-hidden="true" />
                            <Input id="signin-email" type="email" placeholder="you@cummins.com" value={email} onChange={e => { setEmail(e.target.value); setError('') }} autoComplete="email" required className="pl-9" />
                          </div>
                        </div>
                        <div className="space-y-1.5">
                          <Label htmlFor="signin-password">Password</Label>
                          <div className="relative">
                            <Lock className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" aria-hidden="true" />
                            <Input id="signin-password" type="password" placeholder="&#8226;&#8226;&#8226;&#8226;&#8226;&#8226;&#8226;&#8226;" value={password} onChange={e => { setPassword(e.target.value); setError('') }} autoComplete="current-password" required className="pl-9" />
                          </div>
                        </div>
                        <Button type="submit" disabled={submitting} className="w-full h-11 font-semibold">
                          {submitting ? 'Signing in...' : 'Sign In'}
                        </Button>
                        <Separator />
                        <Button type="button" variant="outline" onClick={handleMagicLink} disabled={submitting} className="w-full gap-2">
                          <Zap className="h-4 w-4" aria-hidden="true" />
                          Send Magic Link
                        </Button>
                        <button type="button" onClick={() => setShowReset(true)} className="w-full text-xs text-muted-foreground hover:text-foreground transition-colors text-center cursor-pointer">
                          Forgot password?
                        </button>
                      </form>
                    )}
                  </CardContent>
                </Card>
              </TabsContent>

              <TabsContent value="signup">
                <Card className="shadow-lg border-border/50">
                  <CardHeader className="text-center pb-4">
                    <CardTitle className="text-2xl font-bold tracking-tight">Create Account</CardTitle>
                    <CardDescription>Join the CumminsTech AI platform</CardDescription>
                  </CardHeader>
                  <CardContent>
                    {error && (
                      <Alert variant="destructive" className="mb-4">
                        <AlertDescription>{error}</AlertDescription>
                      </Alert>
                    )}
                    {info && (
                      <Alert className="mb-4">
                        <AlertDescription>{info}</AlertDescription>
                      </Alert>
                    )}
                    <form onSubmit={handleSignUp} className="space-y-4" noValidate>
                      <div className="space-y-1.5">
                        <Label htmlFor="signup-name">Full Name</Label>
                        <div className="relative">
                          <User className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" aria-hidden="true" />
                          <Input id="signup-name" placeholder="Alex Rivera" value={signUpName} onChange={e => { setSignUpName(e.target.value); setError('') }} autoComplete="name" required aria-required="true" className="pl-9" />
                        </div>
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="signup-email">Email</Label>
                        <div className="relative">
                          <Mail className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" aria-hidden="true" />
                          <Input id="signup-email" type="email" placeholder="you@cummins.com" value={email} onChange={e => { setEmail(e.target.value); setError('') }} autoComplete="email" required aria-required="true" className="pl-9" />
                        </div>
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="signup-password">Password</Label>
                        <div className="relative">
                          <Lock className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" aria-hidden="true" />
                          <Input id="signup-password" type="password" placeholder="Min 8 characters" value={password} onChange={e => { setPassword(e.target.value); setError('') }} autoComplete="new-password" required aria-required="true" className="pl-9" />
                        </div>
                      </div>
                      <RoleSelector value={signUpRole} onChange={setSignUpRole} />
                      <Button type="submit" disabled={submitting} className="w-full h-11 font-semibold">
                        {submitting ? 'Creating account...' : 'Create Account'}
                      </Button>
                    </form>
                  </CardContent>
                </Card>
              </TabsContent>
            </Tabs>
          ) : (
            <>
              <Alert className="mb-5 border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-200">
                <AlertDescription className="text-xs">
                  Demo mode — Supabase not configured. Add <code className="font-mono text-[11px]">VITE_SUPABASE_URL</code> and <code className="font-mono text-[11px]">VITE_SUPABASE_ANON_KEY</code> to enable full auth.
                </AlertDescription>
              </Alert>
              <Card className="shadow-lg border-border/50">
                <CardHeader className="text-center pb-4">
                  <CardTitle className="text-2xl font-bold tracking-tight">Sign In</CardTitle>
                  <CardDescription>Enter your name to continue in demo mode</CardDescription>
                </CardHeader>
                <CardContent>
                  <form onSubmit={handleDemoSubmit} className="space-y-5" aria-label="Demo sign in form" noValidate>
                    {error && (
                      <Alert variant="destructive">
                        <AlertDescription>{error}</AlertDescription>
                      </Alert>
                    )}
                    <div className="space-y-1.5">
                      <Label htmlFor="demo-name">Your Name</Label>
                      <Input
                        id="demo-name"
                        placeholder="e.g. J. Martinez"
                        value={demoName}
                        onChange={e => { setDemoName(e.target.value); setError('') }}
                        required
                        autoFocus
                        autoComplete="name"
                        aria-required="true"
                      />
                    </div>
                    <RoleSelector value={demoRole} onChange={setDemoRole} />
                    <Button type="submit" className="w-full h-11 font-semibold">
                      Enter as {demoRole === 'supervisor' ? 'Supervisor' : 'Field Tech'}
                    </Button>
                  </form>
                </CardContent>
              </Card>
            </>
          )}

          <p className="mt-5 text-center text-[11px] text-muted-foreground">
            {SUPABASE_CONFIGURED ? 'Secure authentication via Supabase Auth' : 'Demo only — no real Cummins systems connected'}
          </p>
        </div>
      </div>
    </div>
  )
}
