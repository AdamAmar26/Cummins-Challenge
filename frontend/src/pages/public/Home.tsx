import { useRef } from 'react'
import { Link } from 'react-router-dom'
import { motion, useScroll, useTransform } from 'framer-motion'
import { ArrowRight, Brain, ShieldAlert, Activity, Award, ChevronRight } from 'lucide-react'
import { Reveal } from '@/components/public/Reveal'
import { cn } from '@/lib/utils'

const HERO_STATS = [
  { value: '1M+', label: 'Connected Engines' },
  { value: '190+', label: 'Countries' },
  { value: '$34.1B', label: 'Revenue' },
  { value: '69,600', label: 'Employees' },
]

const PROJECTS = [
  { name: 'X15 Efficiency Series Engine', year: 2024, slug: 'x15-engine', gradient: 'from-red-900 to-neutral-900' },
  { name: 'Connected Solutions® Platform', year: 2024, slug: 'connected-diagnostics', gradient: 'from-neutral-800 to-zinc-900' },
  { name: 'AI Triage Engine', year: 2025, slug: 'ai-triage', gradient: 'from-rose-900 to-black' },
  { name: 'Guidanz® Mobile Diagnostics', year: 2023, slug: 'guidanz', gradient: 'from-zinc-800 to-neutral-950' },
  { name: 'Predictive Service Insights', year: 2024, slug: 'predictive-maintenance', gradient: 'from-stone-800 to-neutral-900' },
]

const VALUES = [
  {
    title: 'Who We Are',
    description: 'AI-powered diagnostics platform for Cummins field service operations.',
  },
  {
    title: 'Our Mission',
    description: 'Reduce engine downtime through intelligent, automated triage workflows.',
  },
  {
    title: 'Core Technology',
    description: 'Multi-agent AI: Knowledge, Evidence, Triage, and Escalation agents working in concert.',
  },
]

const SERVICES = [
  {
    title: 'AI-Powered Triage',
    icon: Brain,
    description: 'Automated root cause analysis with confidence scoring and risk assessment.',
  },
  {
    title: 'Real-Time Escalation',
    icon: ShieldAlert,
    description: 'Smart escalation when AI confidence is low or safety-critical actions are detected.',
  },
  {
    title: 'Predictive Diagnostics',
    icon: Activity,
    description: 'Connected Solutions® integration with predictive failure alerts up to 90 days in advance.',
  },
]

const HARMONY_STATS = [
  { value: '< 5 min', label: 'AI triage time' },
  { value: '93%', label: 'First-time fix rate' },
  { value: '24/7', label: 'Real-time monitoring' },
  { value: '4 agents', label: 'In the AI pipeline' },
]

const MILESTONES = [
  {
    year: 2025,
    title: 'Xtern AI Platform Launch',
    description:
      'Multi-agent AI service engineering platform with automated triage, escalation, and supervisor approval workflows.',
  },
  {
    year: 2024,
    title: 'Connected Solutions® Expansion',
    description:
      'Over 1 million Cummins engines connected with remote diagnostics and over-the-air programming.',
  },
  {
    year: 2023,
    title: 'Guidanz® Fast Track Repair',
    description:
      'Accelerated diagnostics tool enabling service locations to prepare for incoming vehicles and minimize downtime.',
  },
]

/* ────────────────────────────────────────────────────────── */

export default function Home() {
  const showcaseRef = useRef<HTMLDivElement>(null)
  const { scrollYProgress } = useScroll({
    target: showcaseRef,
    offset: ['start end', 'end start'],
  })
  const showcaseX = useTransform(scrollYProgress, [0, 1], ['0%', '-40%'])

  return (
    <>
      {/* ═══ 1. Hero ═══ */}
      <section className="relative min-h-screen flex flex-col justify-center bg-black text-white overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(218,41,28,.12),transparent_70%)]" />

        <div className="relative mx-auto max-w-7xl px-6 py-32 text-center lg:py-44">
          <Reveal delay={0}>
            <p className="mb-4 text-sm font-medium uppercase tracking-[0.25em] text-white/50">
              CumminsTech AI
            </p>
          </Reveal>

          <Reveal delay={0.1}>
            <h1 className="mx-auto max-w-4xl text-5xl font-bold leading-[1.08] tracking-tight sm:text-6xl lg:text-8xl">
              Powering Smarter{' '}
              <span className="bg-gradient-to-r from-cummins-red to-red-400 bg-clip-text text-transparent">
                Field Service
              </span>{' '}
              with AI
            </h1>
          </Reveal>

          <Reveal delay={0.2}>
            <p className="mx-auto mt-6 max-w-2xl text-lg text-white/60 sm:text-xl">
              Cummins' AI-powered service engineering platform — automating
              triage, diagnostics, and escalation for 1&nbsp;million+ connected
              engines worldwide.
            </p>
          </Reveal>

          <Reveal delay={0.3}>
            <div className="mt-10 flex flex-wrap items-center justify-center gap-4">
              <Link
                to="/login"
                className={cn(
                  'inline-flex items-center gap-2 rounded-lg bg-cummins-red px-7 py-3.5 text-sm font-semibold text-white',
                  'transition-colors hover:bg-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cummins-red/60',
                )}
              >
                Launch Platform <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/services"
                className={cn(
                  'inline-flex items-center gap-2 rounded-lg border border-white/20 px-7 py-3.5 text-sm font-semibold text-white',
                  'transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/30',
                )}
              >
                Explore Services
              </Link>
            </div>
          </Reveal>
        </div>

        {/* Stats overlay */}
        <div className="relative border-t border-white/10">
          <div className="mx-auto grid max-w-7xl grid-cols-2 divide-x divide-white/10 sm:grid-cols-4">
            {HERO_STATS.map((stat, i) => (
              <Reveal key={stat.label} delay={0.35 + i * 0.08}>
                <div className="px-6 py-8 text-center">
                  <p className="text-3xl font-bold tabular-nums sm:text-4xl">{stat.value}</p>
                  <p className="mt-1 text-xs uppercase tracking-widest text-white/40">{stat.label}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ═══ 2. Scrolling Project Showcase ═══ */}
      <section ref={showcaseRef} className="overflow-hidden bg-foreground py-28">
        <div className="mx-auto max-w-7xl px-6">
          <Reveal>
            <p className="mb-2 text-sm font-medium uppercase tracking-[0.25em] text-background/40">
              Featured Projects
            </p>
          </Reveal>
          <Reveal delay={0.05}>
            <h2 className="text-3xl font-bold text-background sm:text-4xl">
              Engineering Breakthroughs
            </h2>
          </Reveal>
        </div>

        <motion.div style={{ x: showcaseX }} className="mt-14 flex gap-6 pl-6">
          {PROJECTS.map((project, i) => (
            <Reveal key={project.slug} delay={0.1 + i * 0.07} direction="left">
              <Link
                to={`/projects/${project.slug}`}
                className="group relative block w-[340px] shrink-0 sm:w-[420px]"
              >
                <div
                  className={cn(
                    'aspect-[4/3] rounded-2xl bg-gradient-to-br transition-transform duration-500 group-hover:scale-[1.03]',
                    project.gradient,
                  )}
                >
                  <div className="flex h-full flex-col justify-end p-6">
                    <span className="text-xs font-medium uppercase tracking-widest text-white/50">
                      {project.year}
                    </span>
                    <h3 className="mt-1 text-xl font-semibold text-white">{project.name}</h3>
                  </div>
                </div>
              </Link>
            </Reveal>
          ))}
        </motion.div>
      </section>

      {/* ═══ 3. About Preview ═══ */}
      <section className="bg-background py-28">
        <div className="mx-auto grid max-w-7xl gap-16 px-6 lg:grid-cols-2 lg:gap-24">
          {/* Left column */}
          <div>
            <Reveal>
              <p className="mb-2 text-sm font-medium uppercase tracking-[0.25em] text-muted-foreground">
                About CumminsTech AI
              </p>
            </Reveal>
            <Reveal delay={0.05}>
              <h2 className="text-3xl font-bold leading-snug tracking-tight sm:text-4xl">
                Since 1919, Cummins has been the creator of power solutions the
                world depends on.
              </h2>
            </Reveal>
            <Reveal delay={0.1}>
              <p className="mt-6 text-lg leading-relaxed text-muted-foreground">
                The Xtern Service Engineering platform uses multi-agent AI to
                automate field service triage, escalation, and knowledge
                retrieval — connecting frontline technicians with decades of
                engineering intelligence in real time.
              </p>
            </Reveal>
            <Reveal delay={0.15}>
              <Link
                to="/about"
                className="mt-8 inline-flex items-center gap-2 text-sm font-semibold text-cummins-red transition-colors hover:text-red-700"
              >
                Learn More <ChevronRight className="h-4 w-4" />
              </Link>
            </Reveal>
          </div>

          {/* Right column — value cards */}
          <div className="flex flex-col gap-5">
            {VALUES.map((v, i) => (
              <Reveal key={v.title} delay={0.08 + i * 0.08} direction="right">
                <div className="rounded-2xl border border-border bg-card p-6">
                  <h3 className="text-lg font-semibold">{v.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    {v.description}
                  </p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ═══ 4. Services Preview ═══ */}
      <section className="bg-foreground py-28">
        <div className="mx-auto max-w-7xl px-6">
          <Reveal>
            <p className="mb-2 text-sm font-medium uppercase tracking-[0.25em] text-background/40">
              What We Offer
            </p>
          </Reveal>
          <Reveal delay={0.05}>
            <h2 className="text-3xl font-bold text-background sm:text-4xl">
              Intelligent Service Engineering Solutions
            </h2>
          </Reveal>

          <div className="mt-14 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {SERVICES.map((svc, i) => (
              <Reveal key={svc.title} delay={0.1 + i * 0.08}>
                <div
                  className={cn(
                    'group rounded-2xl border border-white/10 bg-white/5 p-8 transition-colors hover:bg-white/10',
                  )}
                >
                  <svc.icon className="h-8 w-8 text-cummins-red" />
                  <h3 className="mt-5 text-xl font-semibold text-background">{svc.title}</h3>
                  <p className="mt-3 text-sm leading-relaxed text-background/60">
                    {svc.description}
                  </p>
                </div>
              </Reveal>
            ))}
          </div>

          <Reveal delay={0.35}>
            <div className="mt-12 text-center">
              <Link
                to="/services"
                className="inline-flex items-center gap-2 text-sm font-semibold text-cummins-red transition-colors hover:text-red-400"
              >
                View All Services <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </Reveal>
        </div>
      </section>

      {/* ═══ 5. Harmony Section ═══ */}
      <section className="bg-black py-28 text-white">
        <div className="mx-auto grid max-w-7xl gap-16 px-6 lg:grid-cols-2 lg:gap-24">
          <div>
            <Reveal>
              <h2 className="text-3xl font-bold leading-snug tracking-tight sm:text-4xl">
                Where Engineering Meets Intelligence
              </h2>
            </Reveal>
            <Reveal delay={0.08}>
              <p className="mt-6 text-lg leading-relaxed text-white/60">
                The platform bridges Cummins' 100+ years of engine expertise and
                modern AI — translating service manuals, technical bulletins, and
                diagnostic codes into actionable intelligence that field
                technicians can trust.
              </p>
            </Reveal>
            <Reveal delay={0.14}>
              <p className="mt-4 text-lg leading-relaxed text-white/60">
                Real-time collaboration between field techs and supervisors
                ensures every escalation is reviewed, every safety-critical
                action is approved, and every resolution feeds back into the
                knowledge base for continuous improvement.
              </p>
            </Reveal>
          </div>

          <div className="grid grid-cols-2 gap-4">
            {HARMONY_STATS.map((s, i) => (
              <Reveal key={s.label} delay={0.1 + i * 0.07}>
                <div className="flex flex-col items-center justify-center rounded-2xl border border-white/10 bg-white/5 p-8 text-center">
                  <p className="text-3xl font-bold tabular-nums">{s.value}</p>
                  <p className="mt-2 text-xs uppercase tracking-widest text-white/40">
                    {s.label}
                  </p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ═══ 6. Awards / Recognition ═══ */}
      <section className="bg-background py-28">
        <div className="mx-auto max-w-7xl px-6">
          <Reveal>
            <div className="flex items-center gap-3">
              <Award className="h-6 w-6 text-cummins-red" />
              <p className="text-sm font-medium uppercase tracking-[0.25em] text-muted-foreground">
                Recognition
              </p>
            </div>
          </Reveal>
          <Reveal delay={0.05}>
            <h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
              Technology Milestones
            </h2>
          </Reveal>

          <div className="mt-14 grid gap-8 lg:grid-cols-3">
            {MILESTONES.map((m, i) => (
              <Reveal key={m.year} delay={0.1 + i * 0.1}>
                <div className="rounded-2xl border border-border bg-card p-8">
                  <span className="inline-block rounded-md bg-cummins-red/10 px-3 py-1 text-xs font-bold text-cummins-red">
                    {m.year}
                  </span>
                  <h3 className="mt-4 text-xl font-semibold">{m.title}</h3>
                  <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                    {m.description}
                  </p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>
    </>
  )
}
