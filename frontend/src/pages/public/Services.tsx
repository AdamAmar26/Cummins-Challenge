import { Link } from 'react-router-dom'
import {
  Brain,
  ShieldAlert,
  Activity,
  BookOpen,
  ClipboardCheck,
  LayoutDashboard,
  WifiOff,
  ScrollText,
  Radio,
  ArrowRight,
} from 'lucide-react'
import { Reveal } from '@/components/public/Reveal'
import { cn } from '@/lib/utils'

const PRIMARY_SERVICES = [
  {
    icon: Brain,
    title: 'AI-Powered Triage',
    description:
      'Our multi-agent AI system analyzes fault codes, sensor readings, and service history to identify root causes with confidence scoring. The TriageAgent evaluates risk levels and recommends next steps, while the EscalationAgent determines if supervisor approval is required.',
  },
  {
    icon: ShieldAlert,
    title: 'Real-Time Escalation Management',
    description:
      'When AI confidence drops below threshold or safety-critical actions are detected, the system automatically escalates to supervisors. Real-time WebSocket notifications ensure immediate response, while the approval workflow maintains full audit trails.',
  },
  {
    icon: Activity,
    title: 'Predictive Diagnostics & Monitoring',
    description:
      'Integrated with Cummins Connected Solutions\u00ae, our platform leverages data from 1M+ connected engines. Predictive Service Insights alert teams to potential failures up to 90 days in advance, enabling proactive maintenance scheduling.',
  },
]

const ADDITIONAL_SERVICES = [
  {
    icon: BookOpen,
    title: 'Knowledge Base Retrieval',
    description:
      'AI-powered fault code lookup against Cummins\u2019 comprehensive service database. Matches SPN/FMI codes with severity, affected systems, and implied risk levels for instant technical context.',
  },
  {
    icon: ClipboardCheck,
    title: 'Evidence Collection Workflow',
    description:
      'Guided evidence gathering ensures technicians capture all necessary diagnostic data. The EvidenceAgent identifies missing information and suggests additional data points to improve triage accuracy.',
  },
  {
    icon: LayoutDashboard,
    title: 'Supervisor Approval Dashboard',
    description:
      'Purpose-built back-office interface for supervisors to review AI recommendations, approve or deny escalated tickets, and track team performance with real-time analytics.',
  },
  {
    icon: WifiOff,
    title: 'Offline Field Operations',
    description:
      'Progressive Web App with IndexedDB storage enables full ticket creation and evidence collection offline. Automatic sync queue processes pending changes when connectivity is restored.',
  },
  {
    icon: ScrollText,
    title: 'Audit & Compliance Logging',
    description:
      'Every AI decision, human approval, and workflow event is immutably logged with timestamps, confidence scores, and full input/output JSON. Supports regulatory compliance and continuous model improvement.',
  },
  {
    icon: Radio,
    title: 'Live Operations Theater',
    description:
      'Real-time visualization of all active workflows across the fleet. Supervisors can monitor agent pipeline stages, track escalation status, and identify bottlenecks in the service process.',
  },
]

export default function Services() {
  return (
    <>
      {/* ─── Page Hero ─── */}
      <section className="relative bg-foreground text-background pt-32 pb-24 overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,hsl(4_74%_48%/0.08),transparent_60%)]" />
        <div className="relative max-w-7xl mx-auto px-6 lg:px-10">
          <Reveal>
            <span className="inline-block text-xs font-semibold uppercase tracking-[0.25em] text-primary mb-6">
              Our Services
            </span>
          </Reveal>
          <Reveal delay={0.1}>
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight leading-[1.1] max-w-3xl">
              Intelligent Service Engineering Solutions
            </h1>
          </Reveal>
          <Reveal delay={0.2}>
            <p className="mt-6 text-lg sm:text-xl text-background/60 max-w-2xl leading-relaxed">
              A comprehensive AI platform powering every stage of Cummins service
              engineering — from automated triage and predictive diagnostics to
              real-time escalation management and compliance logging.
            </p>
          </Reveal>
        </div>
      </section>

      {/* ─── Primary Services ─── */}
      <section className="py-24 lg:py-32 bg-background">
        <div className="max-w-7xl mx-auto px-6 lg:px-10">
          <div className="grid gap-8 lg:gap-10">
            {PRIMARY_SERVICES.map((service, i) => (
              <Reveal key={service.title} delay={i * 0.1}>
                <div
                  className={cn(
                    'group relative rounded-xl border border-border bg-card p-8 sm:p-10 lg:p-12',
                    'transition-all duration-300 hover:border-primary/30 hover:shadow-lg hover:shadow-primary/5'
                  )}
                >
                  <div className="flex flex-col lg:flex-row lg:items-start gap-6 lg:gap-10">
                    <div className="flex-shrink-0 w-14 h-14 rounded-lg bg-primary/10 flex items-center justify-center">
                      <service.icon className="h-7 w-7 text-primary" />
                    </div>
                    <div className="flex-1 space-y-3">
                      <h3 className="text-xl sm:text-2xl font-bold tracking-tight text-card-foreground">
                        {service.title}
                      </h3>
                      <p className="text-muted-foreground leading-relaxed max-w-2xl">
                        {service.description}
                      </p>
                    </div>
                    <ArrowRight className="hidden lg:block h-5 w-5 text-muted-foreground/40 group-hover:text-primary group-hover:translate-x-1 transition-all flex-shrink-0 mt-2" />
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ─── Additional Capabilities ─── */}
      <section className="py-24 lg:py-32 bg-muted/50">
        <div className="max-w-7xl mx-auto px-6 lg:px-10">
          <Reveal>
            <div className="text-center mb-16">
              <span className="inline-block text-xs font-semibold uppercase tracking-[0.25em] text-primary mb-4">
                Capabilities
              </span>
              <h2 className="text-3xl sm:text-4xl font-bold tracking-tight">
                Additional Capabilities
              </h2>
            </div>
          </Reveal>

          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {ADDITIONAL_SERVICES.map((service, i) => (
              <Reveal key={service.title} delay={i * 0.08}>
                <div
                  className={cn(
                    'group h-full rounded-xl border border-border bg-card p-8',
                    'transition-all duration-300 hover:border-primary/30 hover:shadow-lg hover:shadow-primary/5'
                  )}
                >
                  <div className="w-11 h-11 rounded-lg bg-primary/10 flex items-center justify-center mb-5">
                    <service.icon className="h-5 w-5 text-primary" />
                  </div>
                  <h3 className="text-lg font-bold tracking-tight text-card-foreground mb-2">
                    {service.title}
                  </h3>
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    {service.description}
                  </p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ─── Contact CTA ─── */}
      <section className="py-24 lg:py-32 bg-foreground text-background">
        <div className="max-w-7xl mx-auto px-6 lg:px-10">
          <div className="grid lg:grid-cols-2 gap-16 lg:gap-24 items-start">
            <Reveal>
              <div className="space-y-6">
                <span className="inline-block text-xs font-semibold uppercase tracking-[0.25em] text-primary">
                  Get in Touch
                </span>
                <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight leading-[1.1]">
                  Build a project with us
                </h2>
                <p className="text-background/60 leading-relaxed max-w-md">
                  Ready to transform your service operations with AI? Reach out
                  and our team will scope a solution tailored to your fleet.
                </p>
                <Link
                  to="/contact"
                  className={cn(
                    'inline-flex items-center gap-2 text-sm font-semibold text-primary',
                    'hover:underline underline-offset-4'
                  )}
                >
                  Or visit our contact page
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </Reveal>

            <Reveal delay={0.15}>
              <form
                onSubmit={(e) => e.preventDefault()}
                className="space-y-5"
              >
                <div className="space-y-2">
                  <label htmlFor="name" className="text-sm font-medium text-background/80">
                    Name
                  </label>
                  <input
                    id="name"
                    type="text"
                    placeholder="Your name"
                    className={cn(
                      'w-full rounded-md border border-border bg-transparent px-4 py-3 text-sm text-background',
                      'placeholder:text-background/30 focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent',
                      'transition-colors'
                    )}
                  />
                </div>
                <div className="space-y-2">
                  <label htmlFor="email" className="text-sm font-medium text-background/80">
                    Email
                  </label>
                  <input
                    id="email"
                    type="email"
                    placeholder="you@company.com"
                    className={cn(
                      'w-full rounded-md border border-border bg-transparent px-4 py-3 text-sm text-background',
                      'placeholder:text-background/30 focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent',
                      'transition-colors'
                    )}
                  />
                </div>
                <div className="space-y-2">
                  <label htmlFor="message" className="text-sm font-medium text-background/80">
                    Message
                  </label>
                  <textarea
                    id="message"
                    rows={4}
                    placeholder="Tell us about your project..."
                    className={cn(
                      'w-full rounded-md border border-border bg-transparent px-4 py-3 text-sm text-background resize-none',
                      'placeholder:text-background/30 focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent',
                      'transition-colors'
                    )}
                  />
                </div>
                <button
                  type="submit"
                  className={cn(
                    'inline-flex items-center gap-2 rounded-md px-6 py-3 text-sm font-semibold',
                    'bg-primary text-primary-foreground hover:bg-primary/90',
                    'transition-all hover:shadow-lg hover:shadow-primary/25'
                  )}
                >
                  Send Message
                  <ArrowRight className="h-4 w-4" />
                </button>
              </form>
            </Reveal>
          </div>
        </div>
      </section>
    </>
  )
}
