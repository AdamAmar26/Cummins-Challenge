import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { Reveal } from '@/components/public/Reveal'
import { cn } from '@/lib/utils'

const PROJECTS = [
  {
    slug: 'ai-triage',
    title: 'AI Triage Engine',
    year: '2025',
    category: 'Artificial Intelligence',
    description:
      'Multi-agent AI system for automated root cause analysis and risk assessment',
    image: '/images/project-ai.jpg',
  },
  {
    slug: 'connected-diagnostics',
    title: 'Connected Solutions\u00ae Platform',
    year: '2024',
    category: 'IoT & Telematics',
    description:
      '1M+ connected engines with remote diagnostics and OTA programming',
    image: '/images/project-iot.jpg',
  },
  {
    slug: 'field-service',
    title: 'Field Service PWA',
    year: '2025',
    category: 'Mobile Application',
    description:
      'Offline-first progressive web app for field technicians',
    image: '/images/project-mobile.jpg',
  },
  {
    slug: 'predictive-maintenance',
    title: 'Predictive Service Insights',
    year: '2024',
    category: 'Machine Learning',
    description:
      'Predict component failures up to 90 days in advance',
    image: '/images/project-predictive.jpg',
  },
  {
    slug: 'x15-engine',
    title: 'X15 Efficiency Series',
    year: '2024',
    category: 'Engine Technology',
    description: 'Next-generation 15-liter diesel engine platform',
    image: '/images/hero-engine.jpg',
  },
  {
    slug: 'guidanz',
    title: 'Guidanz\u00ae Fast Track Repair',
    year: '2023',
    category: 'Service Tools',
    description:
      'Accelerated diagnostics for minimized truck downtime',
    image: '/images/technician-work.jpg',
  },
] as const

export default function Projects() {
  return (
    <main className="bg-neutral-950 text-white">
      {/* ── Hero with Background ── */}
      <section className="relative pt-32 pb-20 px-6 lg:px-12 overflow-hidden">
        <div className="absolute inset-0">
          <img
            src="/images/data-center.jpg"
            alt="Technology infrastructure"
            className="h-full w-full object-cover opacity-20"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-neutral-950/90 to-neutral-950" />
        </div>
        <div className="relative mx-auto max-w-5xl text-center">
          <Reveal>
            <span className="inline-block rounded-full border border-white/10 bg-white/5 px-4 py-1.5 text-xs uppercase tracking-widest text-neutral-400">
              Our Projects
            </span>
          </Reveal>

          <Reveal delay={0.1}>
            <h1 className="mt-6 text-4xl font-bold tracking-tight sm:text-5xl lg:text-6xl">
              A Visual Journey Through
              <br className="hidden sm:block" /> Our Solutions
            </h1>
          </Reveal>

          <Reveal delay={0.2}>
            <p className="mx-auto mt-6 max-w-2xl text-lg text-neutral-400">
              Explore the portfolio of products and platforms that power
              Cummins' digital transformation — from AI-driven diagnostics to
              next-generation engine technology.
            </p>
          </Reveal>
        </div>
      </section>

      {/* ── Project Grid with Real Images ── */}
      <section className="px-6 pb-32 lg:px-12">
        <div className="mx-auto grid max-w-6xl grid-cols-1 gap-6 md:grid-cols-2">
          {PROJECTS.map((project, i) => (
            <Reveal key={project.slug} delay={i * 0.08}>
              <Link
                to={`/projects/${project.slug}`}
                className="group relative block overflow-hidden rounded-xl"
              >
                <div className="aspect-[4/3] w-full overflow-hidden">
                  <img
                    src={project.image}
                    alt={project.title}
                    className={cn(
                      'h-full w-full object-cover transition-transform duration-700 group-hover:scale-110',
                    )}
                  />
                </div>

                <div className="absolute inset-0 flex flex-col justify-end bg-gradient-to-t from-black/80 via-black/30 to-transparent p-6 lg:p-8">
                  <span className="mb-2 inline-block w-fit rounded-full bg-white/10 px-3 py-1 text-xs font-medium backdrop-blur-sm">
                    {project.year}
                  </span>
                  <h3 className="text-xl font-semibold lg:text-2xl">
                    {project.title}
                  </h3>
                  <p className="mt-1 text-sm text-neutral-300">
                    {project.category}
                  </p>

                  <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-white opacity-0 transition-all duration-300 group-hover:opacity-100 group-hover:translate-x-1">
                    View Project <ArrowRight className="h-4 w-4" />
                  </span>
                </div>
              </Link>
            </Reveal>
          ))}
        </div>
      </section>
    </main>
  )
}
