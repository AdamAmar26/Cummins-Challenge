import { useRef } from 'react'
import { Link } from 'react-router-dom'
import { motion, useScroll, useTransform } from 'framer-motion'
import {
  ArrowRight,
  Brain,
  ShieldAlert,
  Activity,
  Award,
  ChevronRight,
  Cpu,
  Globe,
  Users,
} from 'lucide-react'
import { Reveal } from '@/components/public/Reveal'
import { cn } from '@/lib/utils'

const HERO_STATS = [
  { value: '1M+', label: 'Connected Engines' },
  { value: '190+', label: 'Countries' },
  { value: '$34.1B', label: 'Revenue (2024)' },
  { value: '69,600', label: 'Employees' },
]

const PROJECTS = [
  {
    name: 'X15 Efficiency Series Engine',
    year: 2024,
    slug: 'x15-engine',
    image: '/images/hero-engine.jpg',
  },
  {
    name: 'Connected Solutions® Platform',
    year: 2024,
    slug: 'connected-diagnostics',
    image: '/images/project-iot.jpg',
  },
  {
    name: 'AI Triage Engine',
    year: 2025,
    slug: 'ai-triage',
    image: '/images/project-ai.jpg',
  },
  {
    name: 'Guidanz® Mobile Diagnostics',
    year: 2023,
    slug: 'guidanz',
    image: '/images/technician-work.jpg',
  },
  {
    name: 'Predictive Service Insights',
    year: 2024,
    slug: 'predictive-maintenance',
    image: '/images/project-predictive.jpg',
  },
]

const VALUES = [
  {
    title: 'Who We Are',
    description:
      'AI-powered diagnostics platform for Cummins field service operations — trusted by 69,600 employees across 190 countries.',
  },
  {
    title: 'Our Mission',
    description:
      'Reduce engine downtime through intelligent, automated triage workflows and human-in-the-loop safety approvals.',
  },
  {
    title: 'Core Technology',
    description:
      'Multi-agent AI: Knowledge, Evidence, Triage, and Escalation agents working in concert with local LLM inference.',
  },
]

const SERVICES = [
  {
    title: 'AI-Powered Triage',
    icon: Brain,
    description:
      'Automated root cause analysis with confidence scoring, risk assessment, and structured diagnostic recommendations.',
  },
  {
    title: 'Real-Time Escalation',
    icon: ShieldAlert,
    description:
      'Smart escalation when AI confidence is low or safety-critical actions are detected — supervisor WebSocket alerts in < 1s.',
  },
  {
    title: 'Predictive Diagnostics',
    icon: Activity,
    description:
      'Connected Solutions® integration with predictive failure alerts and remote diagnostics across a million-plus connected engines.',
  },
]

const HARMONY_STATS = [
  { value: '< 5 min', label: 'AI triage time' },
  { value: '4', label: 'Specialized AI agents' },
  { value: '24/7', label: 'Real-time monitoring' },
  { value: '100%', label: 'Auditable decisions' },
]

const MILESTONES = [
  {
    year: 2025,
    title: 'Xtern AI Platform Launch',
    description:
      'Multi-agent AI service engineering platform with automated triage, escalation, and supervisor approval workflows — built for the Xtern Challenge.',
  },
  {
    year: 2024,
    title: 'Connected Solutions® Expansion',
    description:
      'Over 1 million Cummins engines connected with remote diagnostics and over-the-air programming across North America, Europe, and Asia-Pacific.',
  },
  {
    year: 2023,
    title: 'Guidanz® Fast Track Repair',
    description:
      'Accelerated diagnostics tool enabling service locations to prepare for incoming vehicles and minimize downtime by 48%.',
  },
]

const TRUSTED_BY = [
  { name: 'Fortune 500', icon: Award },
  { name: 'Global Fleet', icon: Globe },
  { name: 'AI-Driven', icon: Cpu },
  { name: '69,600 Team', icon: Users },
]

export default function Home() {
  const showcaseRef = useRef<HTMLDivElement>(null)
  const { scrollYProgress } = useScroll({
    target: showcaseRef,
    offset: ['start end', 'end start'],
  })
  const showcaseX = useTransform(scrollYProgress, [0, 1], ['0%', '-40%'])

  return (
    <>
      {/* ═══ 1. Hero with Background Image ═══ */}
      <section className="relative min-h-screen flex flex-col justify-center overflow-hidden">
        <div className="absolute inset-0">
          <img
            src="/images/hero-engine.jpg"
            alt="Cummins diesel engine"
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-black/70 via-black/60 to-black" />
        </div>

        <div className="relative mx-auto max-w-7xl px-6 py-32 text-center text-white lg:py-44">
          <Reveal delay={0}>
            <p className="mb-4 text-sm font-medium uppercase tracking-[0.25em] text-white/50">
              Since 1919 — Powering What Matters
            </p>
          </Reveal>

          <Reveal delay={0.1}>
            <h1 className="mx-auto max-w-5xl text-5xl font-bold leading-[1.06] tracking-tight sm:text-6xl lg:text-8xl">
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
                  'inline-flex items-center gap-2 rounded-lg bg-cummins-red px-8 py-4 text-sm font-semibold text-white',
                  'transition-all hover:bg-red-700 hover:shadow-lg hover:shadow-red-900/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cummins-red/60',
                )}
              >
                Launch Platform <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/services"
                className={cn(
                  'inline-flex items-center gap-2 rounded-lg border border-white/20 px-8 py-4 text-sm font-semibold text-white',
                  'transition-all hover:bg-white/10 hover:border-white/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/30',
                )}
              >
                Explore Services
              </Link>
            </div>
          </Reveal>
        </div>

        {/* Stats overlay */}
        <div className="relative border-t border-white/10 bg-black/40 backdrop-blur-md">
          <div className="mx-auto grid max-w-7xl grid-cols-2 divide-x divide-white/10 sm:grid-cols-4">
            {HERO_STATS.map((stat, i) => (
              <Reveal key={stat.label} delay={0.35 + i * 0.08}>
                <div className="px-6 py-8 text-center text-white">
                  <p className="text-3xl font-bold tabular-nums sm:text-4xl">{stat.value}</p>
                  <p className="mt-1 text-xs uppercase tracking-widest text-white/40">{stat.label}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ═══ 2. Scrolling Project Showcase ═══ */}
      <section ref={showcaseRef} className="overflow-hidden bg-neutral-950 py-28">
        <div className="mx-auto max-w-7xl px-6">
          <Reveal>
            <p className="mb-2 text-sm font-medium uppercase tracking-[0.25em] text-white/40">
              Featured Projects
            </p>
          </Reveal>
          <Reveal delay={0.05}>
            <h2 className="text-3xl font-bold text-white sm:text-4xl">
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
                <div className="aspect-[4/3] overflow-hidden rounded-2xl">
                  <img
                    src={project.image}
                    alt={project.name}
                    className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-110"
                  />
                  <div className="absolute inset-0 rounded-2xl bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                  <div className="absolute inset-0 flex h-full flex-col justify-end p-6">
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

          <div className="flex flex-col gap-5">
            {VALUES.map((v, i) => (
              <Reveal key={v.title} delay={0.08 + i * 0.08} direction="right">
                <div className="rounded-2xl border border-border bg-card p-6 transition-all duration-300 hover:shadow-lg hover:shadow-primary/5 hover:border-primary/20">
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

      {/* ═══ 4. Full-Width Image Divider ═══ */}
      <Reveal>
        <section className="relative h-[50vh] overflow-hidden">
          <img
            src="/images/construction-site.jpg"
            alt="Heavy machinery at a construction site powered by Cummins"
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
            <div className="text-center text-white px-6">
              <p className="text-sm font-medium uppercase tracking-[0.25em] text-white/60 mb-3">
                Trusted Worldwide
              </p>
              <h2 className="text-3xl font-bold sm:text-5xl max-w-3xl">
                Wherever engines run, CumminsTech AI delivers
              </h2>
            </div>
          </div>
        </section>
      </Reveal>

      {/* ═══ 5. Services Preview ═══ */}
      <section className="bg-neutral-950 py-28 text-white">
        <div className="mx-auto max-w-7xl px-6">
          <Reveal>
            <p className="mb-2 text-sm font-medium uppercase tracking-[0.25em] text-white/40">
              What We Offer
            </p>
          </Reveal>
          <Reveal delay={0.05}>
            <h2 className="text-3xl font-bold sm:text-4xl">
              Intelligent Service Engineering Solutions
            </h2>
          </Reveal>

          <div className="mt-14 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {SERVICES.map((svc, i) => (
              <Reveal key={svc.title} delay={0.1 + i * 0.08}>
                <div
                  className={cn(
                    'group rounded-2xl border border-white/10 bg-white/5 p-8 transition-all duration-300',
                    'hover:bg-white/10 hover:border-white/20 hover:shadow-lg hover:shadow-red-900/10',
                  )}
                >
                  <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-lg bg-cummins-red/15">
                    <svc.icon className="h-6 w-6 text-cummins-red" />
                  </div>
                  <h3 className="text-xl font-semibold">{svc.title}</h3>
                  <p className="mt-3 text-sm leading-relaxed text-white/60">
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

      {/* ═══ 6. Harmony Section with Image ═══ */}
      <section className="relative overflow-hidden bg-black py-28 text-white">
        <div className="absolute inset-0 opacity-20">
          <img
            src="/images/technology-ai.jpg"
            alt=""
            className="h-full w-full object-cover"
          />
        </div>
        <div className="relative mx-auto grid max-w-7xl gap-16 px-6 lg:grid-cols-2 lg:gap-24">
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
                <div className="flex flex-col items-center justify-center rounded-2xl border border-white/10 bg-white/5 p-8 text-center backdrop-blur-sm transition-all hover:bg-white/10">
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

      {/* ═══ 7. Trusted By Band ═══ */}
      <section className="border-y border-border bg-muted/30 py-16">
        <div className="mx-auto max-w-7xl px-6">
          <div className="grid grid-cols-2 gap-8 sm:grid-cols-4">
            {TRUSTED_BY.map((item, i) => (
              <Reveal key={item.name} delay={0.05 + i * 0.08}>
                <div className="flex flex-col items-center gap-3 text-center">
                  <item.icon className="h-8 w-8 text-muted-foreground/60" />
                  <span className="text-sm font-semibold tracking-wide text-muted-foreground">
                    {item.name}
                  </span>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ═══ 8. Awards / Recognition ═══ */}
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
                <div className="rounded-2xl border border-border bg-card p-8 transition-all duration-300 hover:shadow-lg hover:shadow-primary/5 hover:border-primary/20">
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
