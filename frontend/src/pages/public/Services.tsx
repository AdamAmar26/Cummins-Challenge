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
  Workflow,
} from 'lucide-react'
import { Reveal } from '@/components/public/Reveal'
import { cn } from '@/lib/utils'

const PRIMARY_SERVICES = [
  {
    icon: Brain,
    title: 'AI-Powered Triage',
    description:
      'Our multi-agent AI system analyzes fault codes, sensor readings, and service history to identify root causes with confidence scoring. The TriageAgent evaluates risk levels and recommends next steps, while the EscalationAgent determines if supervisor approval is required.',
    image: '/images/project-ai.jpg',
  },
  {
    icon: ShieldAlert,
    title: 'Real-Time Escalation Management',
    description:
      'When AI confidence drops below threshold or safety-critical actions are detected, the system automatically escalates to supervisors. Real-time WebSocket notifications ensure immediate response, while the approval workflow maintains full audit trails.',
    image: '/images/data-center.jpg',
  },
  {
    icon: Activity,
    title: 'Predictive Diagnostics & Monitoring',
    description:
      'Integrated with Cummins Connected Solutions\u00ae, our platform leverages data from 1M+ connected engines. Predictive Service Insights alert teams to potential failures up to 90 days in advance, enabling proactive maintenance scheduling.',
    image: '/images/project-predictive.jpg',
  },
]

const PROCESS_STEPS = [
  {
    step: '01',
    title: 'Fault Code Detection',
    description: 'Engine telemetry or technician input triggers a J1939 DTC event. The Knowledge Agent retrieves context from the Cummins fault code database.',
  },
  {
    step: '02',
    title: 'Evidence Collection',
    description: 'The Evidence Agent identifies which sensor readings, measurements, and photos are needed. Technicians capture data through the mobile PWA.',
  },
  {
    step: '03',
    title: 'AI Triage & Risk Assessment',
    description: 'The Triage Agent analyzes all evidence using Mistral 7B to classify risk (LOW/MEDIUM/HIGH), assign confidence scores, and recommend actions.',
  },
  {
    step: '04',
    title: 'Escalation & Approval',
    description: 'The Escalation Agent applies deterministic rules. High-risk or low-confidence cases are routed to supervisors for human-in-the-loop review.',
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
      {/* ─── Page Hero with Background ─── */}
      <section className="relative overflow-hidden pt-32 pb-24">
        <div className="absolute inset-0">
          <img
            src="/images/technician-work.jpg"
            alt="Technician performing diagnostics"
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-black/75 via-black/65 to-neutral-950" />
        </div>
        <div className="relative max-w-7xl mx-auto px-6 lg:px-10">
          <Reveal>
            <span className="inline-block text-xs font-semibold uppercase tracking-[0.25em] text-cummins-red mb-6">
              Our Services
            </span>
          </Reveal>
          <Reveal delay={0.1}>
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight leading-[1.1] max-w-3xl text-white">
              Intelligent Service Engineering Solutions
            </h1>
          </Reveal>
          <Reveal delay={0.2}>
            <p className="mt-6 text-lg sm:text-xl text-white/60 max-w-2xl leading-relaxed">
              A comprehensive AI platform powering every stage of Cummins service
              engineering — from automated triage and predictive diagnostics to
              real-time escalation management and compliance logging.
            </p>
          </Reveal>
        </div>
      </section>

      {/* ─── Primary Services with Images ─── */}
      <section className="py-24 lg:py-32 bg-background">
        <div className="max-w-7xl mx-auto px-6 lg:px-10">
          <div className="grid gap-10">
            {PRIMARY_SERVICES.map((service, i) => (
              <Reveal key={service.title} delay={i * 0.1}>
                <div
                  className={cn(
                    'group relative overflow-hidden rounded-xl border border-border bg-card',
                    'transition-all duration-300 hover:border-primary/30 hover:shadow-xl hover:shadow-primary/5'
                  )}
                >
                  <div className="flex flex-col lg:flex-row">
                    <div className="lg:w-2/5 relative overflow-hidden">
                      <img
                        src={service.image}
                        alt={service.title}
                        className="h-full w-full object-cover min-h-[240px] lg:min-h-full transition-transform duration-700 group-hover:scale-105"
                      />
                      <div className="absolute inset-0 bg-gradient-to-r from-transparent to-card/20 lg:bg-gradient-to-l" />
                    </div>
                    <div className="flex-1 p-8 sm:p-10 lg:p-12 flex flex-col justify-center">
                      <div className="flex-shrink-0 w-14 h-14 rounded-lg bg-primary/10 flex items-center justify-center mb-6">
                        <service.icon className="h-7 w-7 text-primary" />
                      </div>
                      <h3 className="text-xl sm:text-2xl font-bold tracking-tight text-card-foreground">
                        {service.title}
                      </h3>
                      <p className="mt-4 text-muted-foreground leading-relaxed max-w-2xl">
                        {service.description}
                      </p>
                    </div>
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ─── Process / How It Works ─── */}
      <section className="relative py-24 lg:py-32 overflow-hidden">
        <div className="absolute inset-0">
          <img
            src="/images/technology-ai.jpg"
            alt=""
            className="h-full w-full object-cover opacity-10"
          />
          <div className="absolute inset-0 bg-neutral-950" style={{ mixBlendMode: 'multiply' }} />
        </div>
        <div className="relative max-w-7xl mx-auto px-6 lg:px-10 text-white">
          <Reveal>
            <div className="text-center mb-16">
              <div className="flex items-center justify-center gap-2 mb-4">
                <Workflow className="h-5 w-5 text-cummins-red" />
                <span className="text-xs font-semibold uppercase tracking-[0.25em] text-cummins-red">
                  How It Works
                </span>
              </div>
              <h2 className="text-3xl sm:text-4xl font-bold tracking-tight">
                The 4-Agent AI Pipeline
              </h2>
              <p className="mt-4 text-white/50 max-w-2xl mx-auto">
                Every service ticket flows through four specialized agents, each adding intelligence before a human-approved action is taken.
              </p>
            </div>
          </Reveal>

          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {PROCESS_STEPS.map((step, i) => (
              <Reveal key={step.step} delay={i * 0.1}>
                <div className="relative rounded-xl border border-white/10 bg-white/5 p-8 backdrop-blur-sm transition-all hover:bg-white/10 hover:border-white/20 h-full">
                  <span className="text-4xl font-black text-cummins-red/30">{step.step}</span>
                  <h3 className="mt-4 text-lg font-semibold">{step.title}</h3>
                  <p className="mt-3 text-sm leading-relaxed text-white/50">
                    {step.description}
                  </p>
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

      {/* ─── Contact CTA with Image ─── */}
      <section className="relative py-24 lg:py-32 overflow-hidden">
        <div className="absolute inset-0">
          <img
            src="/images/mining-site.jpg"
            alt="Mining site with heavy machinery"
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-black/80" />
        </div>
        <div className="relative max-w-7xl mx-auto px-6 lg:px-10 text-white">
          <div className="grid lg:grid-cols-2 gap-16 lg:gap-24 items-start">
            <Reveal>
              <div className="space-y-6">
                <span className="inline-block text-xs font-semibold uppercase tracking-[0.25em] text-cummins-red">
                  Get in Touch
                </span>
                <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight leading-[1.1]">
                  Build a project with us
                </h2>
                <p className="text-white/60 leading-relaxed max-w-md">
                  Ready to transform your service operations with AI? Reach out
                  and our team will scope a solution tailored to your fleet.
                </p>
                <Link
                  to="/contact"
                  className={cn(
                    'inline-flex items-center gap-2 text-sm font-semibold text-cummins-red',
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
                className="space-y-5 rounded-xl border border-white/10 bg-white/5 backdrop-blur-sm p-8"
              >
                <div className="space-y-2">
                  <label htmlFor="name" className="text-sm font-medium text-white/80">
                    Name
                  </label>
                  <input
                    id="name"
                    type="text"
                    placeholder="Your name"
                    className={cn(
                      'w-full rounded-md border border-white/10 bg-white/5 px-4 py-3 text-sm text-white',
                      'placeholder:text-white/30 focus:outline-none focus:ring-2 focus:ring-cummins-red focus:border-transparent',
                      'transition-colors'
                    )}
                  />
                </div>
                <div className="space-y-2">
                  <label htmlFor="email" className="text-sm font-medium text-white/80">
                    Email
                  </label>
                  <input
                    id="email"
                    type="email"
                    placeholder="you@company.com"
                    className={cn(
                      'w-full rounded-md border border-white/10 bg-white/5 px-4 py-3 text-sm text-white',
                      'placeholder:text-white/30 focus:outline-none focus:ring-2 focus:ring-cummins-red focus:border-transparent',
                      'transition-colors'
                    )}
                  />
                </div>
                <div className="space-y-2">
                  <label htmlFor="message" className="text-sm font-medium text-white/80">
                    Message
                  </label>
                  <textarea
                    id="message"
                    rows={4}
                    placeholder="Tell us about your project..."
                    className={cn(
                      'w-full rounded-md border border-white/10 bg-white/5 px-4 py-3 text-sm text-white resize-none',
                      'placeholder:text-white/30 focus:outline-none focus:ring-2 focus:ring-cummins-red focus:border-transparent',
                      'transition-colors'
                    )}
                  />
                </div>
                <button
                  type="submit"
                  className={cn(
                    'inline-flex items-center gap-2 rounded-md px-6 py-3 text-sm font-semibold',
                    'bg-cummins-red text-white hover:bg-red-700',
                    'transition-all hover:shadow-lg hover:shadow-red-900/25'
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
