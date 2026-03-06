import { Link } from 'react-router-dom'
import { Reveal } from '@/components/public/Reveal'
import { cn } from '@/lib/utils'
import {
  ArrowRight,
  Brain,
  ShieldCheck,
  WifiOff,
  Radio,
} from 'lucide-react'

const VALUES = [
  {
    title: 'Who We Are',
    body: 'An AI-powered service engineering platform purpose-built for Cummins field operations. We combine decades of diesel engine expertise with cutting-edge multi-agent AI to deliver faster, smarter diagnostics.',
  },
  {
    title: 'Our Vision',
    body: 'A future where every Cummins engine is supported by intelligent, real-time AI that predicts failures before they happen, guides technicians through complex repairs, and ensures zero unplanned downtime.',
  },
  {
    title: 'Core Values',
    body: 'Innovation in every workflow. Safety as a non-negotiable. Transparency through auditable AI decisions. Collaboration between human expertise and machine intelligence.',
  },
]

const STATS = [
  { value: '100+', label: 'years of engineering', desc: 'Founded in 1919 in Columbus, Indiana.' },
  { value: '1M+', label: 'connected engines', desc: 'Remote diagnostics via Connected Solutions®.' },
  { value: '$34.1B', label: 'revenue (2024)', desc: 'The financial strength behind continuous innovation.' },
  { value: '190+', label: 'countries & territories', desc: 'Global footprint with 69,600 employees.' },
]

const FEATURES = [
  {
    icon: Brain,
    title: 'Multi-Agent Architecture',
    body: 'Four specialized AI agents (Knowledge, Evidence, Triage, Escalation) work in concert, each contributing domain expertise to deliver comprehensive diagnostic assessments.',
  },
  {
    icon: ShieldCheck,
    title: 'Human-in-the-Loop Safety',
    body: 'High-risk or low-confidence decisions are automatically escalated to supervisors. Every AI recommendation is auditable and transparent.',
  },
  {
    icon: WifiOff,
    title: 'Offline-First PWA',
    body: 'Field technicians can create tickets and collect evidence even without connectivity. Data syncs automatically when back online.',
  },
  {
    icon: Radio,
    title: 'Real-Time Collaboration',
    body: 'Supervisors receive instant escalation alerts, can approve or deny AI recommendations, and communicate directly with field teams.',
  },
]

const LEADERS = [
  {
    name: 'Jennifer Rumsey',
    title: 'Chair & Chief Executive Officer',
    bio: 'Mechanical engineering from Purdue and MIT. Joined Cummins in 2000 and held roles including VP & CTO and President & COO before becoming the first woman Chair & CEO in August 2023.',
    initials: 'JR',
  },
  {
    name: 'Bonnie Fetch',
    title: 'EVP & President, Operations',
    bio: 'Appointed March 2025. Brings 20 years of leadership experience, including roles at Caterpillar and Cummins in general management, HR, and supply chain since joining in 2018.',
    initials: 'BF',
  },
  {
    name: 'Nicole Lamb-Hale',
    title: 'VP & Chief Administrative Officer',
    bio: 'Leads global communications, marketing, government relations, and legal functions. Succeeded Sharon Barner as CAO in 2025.',
    initials: 'NL',
  },
]

export default function About() {
  return (
    <>
      {/* ── Hero with Background Image ── */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0">
          <img
            src="/images/corporate-building.jpg"
            alt="Cummins corporate headquarters"
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-black/70 via-black/60 to-neutral-950" />
        </div>
        <div className="relative mx-auto max-w-7xl px-6 pb-24 pt-36 lg:px-8">
          <Reveal>
            <span className="mb-4 inline-block rounded-full border border-white/20 px-4 py-1.5 text-xs font-medium uppercase tracking-widest text-white/70">
              About Us
            </span>
          </Reveal>
          <Reveal delay={0.1}>
            <h1 className="max-w-4xl text-4xl font-bold leading-[1.1] tracking-tight text-white sm:text-5xl lg:text-6xl">
              Powering Innovation, Engineering Tomorrow
            </h1>
          </Reveal>
          <Reveal delay={0.2}>
            <p className="mt-6 max-w-2xl text-lg leading-relaxed text-white/60">
              Cummins has spent over a century building the engines that move the world.
              CumminsTech AI brings that same engineering rigor to the digital frontier —
              an intelligent platform that transforms field service operations through
              multi-agent AI, real-time collaboration, and offline-first design.
            </p>
          </Reveal>
        </div>
      </section>

      {/* ── Our Story with Image ── */}
      <section className="border-b border-border bg-background">
        <div className="mx-auto grid max-w-7xl gap-12 px-6 py-24 lg:grid-cols-2 lg:gap-20 lg:px-8">
          <div>
            <Reveal>
              <blockquote className="text-2xl font-semibold leading-snug tracking-tight sm:text-3xl">
                &ldquo;To power a more prosperous world — that has been our mission
                since Clessie Cummins founded the company in 1919.&rdquo;
              </blockquote>
            </Reveal>
            <Reveal delay={0.1}>
              <p className="mt-8 text-base leading-relaxed text-muted-foreground">
                Cummins Inc., founded in 1919 in Columbus, Indiana, designs, manufactures,
                and distributes engines, filtration, and power generation products. With
                approximately 69,600 employees across 190 countries and territories,
                Cummins reported $34.1 billion in revenue in 2024. The company operates
                through a network of 600+ company-owned and independent distributors and
                approximately 7,200 dealers worldwide.
              </p>
            </Reveal>
            <Reveal delay={0.2}>
              <p className="mt-6 text-base leading-relaxed text-muted-foreground">
                The CumminsTech AI platform represents the next evolution of field service
                operations. Built as part of the Xtern Service Engineering Challenge, this
                multi-agent AI system automates the diagnostic workflow — from fault code
                knowledge retrieval through evidence collection, triage assessment, and
                intelligent escalation — reducing engine downtime and empowering
                technicians with AI-assisted decision support.
              </p>
            </Reveal>
          </div>

          <Reveal delay={0.15} direction="right">
            <div className="relative overflow-hidden rounded-2xl aspect-[4/3]">
              <img
                src="/images/field-service.jpg"
                alt="Cummins field service technician at work"
                className="h-full w-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
              <div className="absolute bottom-0 left-0 p-8">
                <span className="text-sm font-medium tracking-wide text-white/70">
                  Cummins Inc. &nbsp;|&nbsp; Columbus, IN &nbsp;|&nbsp; Est. 1919
                </span>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      {/* ── Values ── */}
      <section className="border-b border-border bg-background">
        <div className="mx-auto max-w-7xl px-6 py-24 lg:px-8">
          <Reveal>
            <span className="mb-4 inline-block rounded-full border border-border px-4 py-1.5 text-xs font-medium uppercase tracking-widest text-muted-foreground">
              Our Foundation
            </span>
          </Reveal>
          <Reveal delay={0.1}>
            <h2 className="max-w-3xl text-2xl font-semibold leading-snug tracking-tight sm:text-3xl">
              Guided by over a century of engineering excellence, the CumminsTech AI
              platform embodies our commitment to innovation.
            </h2>
          </Reveal>

          <div className="mt-16 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
            {VALUES.map((v, i) => (
              <Reveal key={v.title} delay={0.1 * (i + 1)}>
                <div className="rounded-2xl border border-border bg-card p-8 transition-all duration-300 hover:shadow-lg hover:shadow-primary/5 hover:border-primary/20">
                  <h3 className="text-lg font-semibold tracking-tight">{v.title}</h3>
                  <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                    {v.body}
                  </p>
                </div>
              </Reveal>
            ))}
          </div>

          <Reveal delay={0.4}>
            <p className="mt-16 max-w-3xl text-base leading-relaxed text-muted-foreground">
              Through a unique combination of AI, engineering data, and field service
              expertise, CumminsTech delivers world-class diagnostic intelligence to
              technicians and supervisors across the globe.
            </p>
          </Reveal>
          <Reveal delay={0.45}>
            <Link
              to="/projects"
              className="group mt-6 inline-flex items-center gap-2 text-sm font-medium text-foreground underline underline-offset-4 transition-colors hover:text-primary"
            >
              View Our Projects
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </Link>
          </Reveal>
        </div>
      </section>

      {/* ── Stats Banner with Image Background ── */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0">
          <img
            src="/images/truck-highway.jpg"
            alt="Heavy duty trucks on the highway"
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-black/80" />
        </div>
        <div className="relative mx-auto max-w-7xl px-6 py-24 lg:px-8 text-white">
          <Reveal>
            <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
              Proven at Scale
            </h2>
          </Reveal>
          <div className="mt-16 grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
            {STATS.map((s, i) => (
              <Reveal key={s.value} delay={0.1 * (i + 1)}>
                <div>
                  <p className="text-4xl font-bold tracking-tight lg:text-5xl">
                    {s.value}
                  </p>
                  <p className="mt-2 text-sm font-medium uppercase tracking-widest text-white/60">
                    {s.label}
                  </p>
                  <p className="mt-3 text-sm leading-relaxed text-white/50">
                    {s.desc}
                  </p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ── Why Choose Us ── */}
      <section className="border-b border-border bg-background">
        <div className="mx-auto max-w-7xl px-6 py-24 lg:px-8">
          <Reveal>
            <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
              Why CumminsTech AI
            </h2>
          </Reveal>
          <div className="mt-16 grid gap-8 sm:grid-cols-2">
            {FEATURES.map((f, i) => (
              <Reveal key={f.title} delay={0.1 * (i + 1)}>
                <div className="rounded-2xl border border-border bg-card p-8 transition-all duration-300 hover:shadow-lg hover:shadow-primary/5 hover:border-primary/20">
                  <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10">
                    <f.icon className="h-6 w-6 text-primary" />
                  </div>
                  <h3 className="text-lg font-semibold tracking-tight">
                    {f.title}
                  </h3>
                  <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                    {f.body}
                  </p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ── Leadership ── */}
      <section className="bg-background">
        <div className="mx-auto max-w-7xl px-6 py-24 lg:px-8">
          <Reveal>
            <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
              Cummins Leadership
            </h2>
          </Reveal>
          <div className="mt-16 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
            {LEADERS.map((l, i) => (
              <Reveal key={l.name} delay={0.1 * (i + 1)}>
                <div className="rounded-2xl border border-border bg-card p-8 text-center transition-all duration-300 hover:shadow-lg hover:shadow-primary/5 hover:border-primary/20">
                  <div
                    className={cn(
                      'mx-auto flex h-24 w-24 items-center justify-center rounded-full text-2xl font-bold text-white',
                      i === 0 && 'bg-gradient-to-br from-cummins-red to-red-800',
                      i === 1 && 'bg-gradient-to-br from-neutral-600 to-neutral-800',
                      i === 2 && 'bg-gradient-to-br from-neutral-500 to-neutral-700',
                    )}
                  >
                    {l.initials}
                  </div>
                  <h3 className="mt-6 text-lg font-semibold tracking-tight">
                    {l.name}
                  </h3>
                  <p className="mt-1 text-sm font-medium text-primary">{l.title}</p>
                  <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                    {l.bio}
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
