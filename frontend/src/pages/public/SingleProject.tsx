import { useParams, Link } from 'react-router-dom'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import { Reveal } from '@/components/public/Reveal'
import { cn } from '@/lib/utils'

interface Phase {
  title: string
  description: string
}

interface Project {
  slug: string
  title: string
  year: string
  category: string
  description: string
  image: string
  client: string
  service: string
  location: string
  brief: string
  phases: Phase[]
  solution: string
}

const PROJECTS: Project[] = [
  {
    slug: 'ai-triage',
    title: 'AI Triage Engine',
    year: '2025',
    category: 'Artificial Intelligence',
    description:
      'Multi-agent AI system for automated root cause analysis and risk assessment',
    image: '/images/project-ai.jpg',
    client: 'Cummins Inc.',
    service: 'AI/ML Engineering',
    location: 'Columbus, Indiana',
    brief:
      'Field service operations demanded faster, more accurate fault diagnosis across a fleet of hundreds of thousands of engines. The AI Triage Engine employs a multi-agent architecture \u2014 combining retrieval-augmented generation with real-time telematics \u2014 to deliver root-cause analysis in seconds rather than hours.',
    phases: [
      {
        title: 'Research & Discovery',
        description:
          'Audited 50,000+ historical service tickets and fault-code patterns to establish baseline accuracy targets and identify high-impact failure modes.',
      },
      {
        title: 'Architecture & Development',
        description:
          'Designed a multi-agent orchestration layer backed by vector search over technical manuals and real-time DTC streams for sub-second inference.',
      },
      {
        title: 'Deployment & Optimization',
        description:
          'Rolled out to 12 pilot dealer sites with continuous feedback loops, achieving a 40% reduction in mean-time-to-repair within the first quarter.',
      },
    ],
    solution:
      'The production system pairs a retrieval-augmented LLM with a deterministic rules engine, enabling confident automated triage for common faults while escalating edge cases to human experts. Confidence scoring, audit trails, and real-time WebSocket updates keep supervisors informed at every step.',
  },
  {
    slug: 'connected-diagnostics',
    title: 'Connected Solutions\u00ae Platform',
    year: '2024',
    category: 'IoT & Telematics',
    description:
      '1M+ connected engines with remote diagnostics and OTA programming',
    image: '/images/project-iot.jpg',
    client: 'Cummins Inc.',
    service: 'IoT Platform',
    location: 'Columbus, Indiana',
    brief:
      'With over a million engines in the field, Cummins needed a scalable telematics backbone that could ingest high-frequency sensor data, trigger proactive alerts, and deliver over-the-air calibration updates \u2014 all without impacting uptime.',
    phases: [
      {
        title: 'Research & Discovery',
        description:
          'Mapped the global telematics landscape and evaluated edge-computing gateways to determine optimal data-collection cadence and bandwidth constraints.',
      },
      {
        title: 'Architecture & Development',
        description:
          'Built a cloud-native ingestion pipeline on event-driven microservices capable of processing 2M+ messages per minute with sub-200 ms latency.',
      },
      {
        title: 'Deployment & Optimization',
        description:
          'Phased rollout across North America, Europe, and Asia-Pacific fleets with automated canary deployments and rollback strategies.',
      },
    ],
    solution:
      'The platform combines lightweight edge agents on each ECM with a centralized analytics hub, enabling remote diagnostics, predictive fault alerting, and secure OTA programming \u2014 reducing unplanned downtime by 25% across connected fleets.',
  },
  {
    slug: 'field-service',
    title: 'Field Service PWA',
    year: '2025',
    category: 'Mobile Application',
    description: 'Offline-first progressive web app for field technicians',
    image: '/images/project-mobile.jpg',
    client: 'Cummins Inc.',
    service: 'Mobile Development',
    location: 'Columbus, Indiana',
    brief:
      'Technicians in remote yards and mines often lose connectivity mid-repair. The Field Service PWA gives them full ticket management, AI triage results, and technical documentation that works seamlessly offline and syncs the moment a connection returns.',
    phases: [
      {
        title: 'Research & Discovery',
        description:
          'Shadowed technicians across 8 service sites to map offline pain-points, connectivity gaps, and the critical data they need on-site.',
      },
      {
        title: 'Architecture & Development',
        description:
          'Implemented a service-worker caching strategy with IndexedDB queuing, conflict resolution, and background sync for zero-data-loss offline operation.',
      },
      {
        title: 'Deployment & Optimization',
        description:
          'Launched as an installable PWA across iOS, Android, and desktop with Lighthouse scores above 95 in every category.',
      },
    ],
    solution:
      'A React-based PWA with Workbox service workers stores tickets, manuals, and triage outputs locally. Optimistic UI updates keep the experience snappy, while a deterministic merge strategy resolves conflicts during reconnection \u2014 eliminating the "lost work" frustration technicians previously faced.',
  },
  {
    slug: 'predictive-maintenance',
    title: 'Predictive Service Insights',
    year: '2024',
    category: 'Machine Learning',
    description: 'Predict component failures up to 90 days in advance',
    image: '/images/project-predictive.jpg',
    client: 'Cummins Inc.',
    service: 'Data Science',
    location: 'Columbus, Indiana',
    brief:
      'Unplanned breakdowns cost fleets an average of $1,500 per day in lost revenue. Predictive Service Insights applies survival-analysis models to telematics and maintenance records to forecast component end-of-life up to 90 days out.',
    phases: [
      {
        title: 'Research & Discovery',
        description:
          'Aggregated five years of warranty, telematics, and maintenance data to identify leading indicators for turbocharger, aftertreatment, and fuel-system failures.',
      },
      {
        title: 'Architecture & Development',
        description:
          'Trained gradient-boosted survival models with time-varying covariates, deployed behind a feature store for real-time scoring at fleet scale.',
      },
      {
        title: 'Deployment & Optimization',
        description:
          'Integrated predictions into dealer service scheduling tools, reducing unplanned roadside events by 32% in the first six months.',
      },
    ],
    solution:
      'A feature-store-backed ML pipeline scores every connected engine daily, surfacing actionable maintenance windows to fleet managers and dealers. Explainable-AI dashboards let service planners understand which sensor signals are driving each prediction.',
  },
  {
    slug: 'x15-engine',
    title: 'X15 Efficiency Series',
    year: '2024',
    category: 'Engine Technology',
    description: 'Next-generation 15-liter diesel engine platform',
    image: '/images/hero-engine.jpg',
    client: 'Cummins Inc.',
    service: 'Mechanical Engineering',
    location: 'Columbus, Indiana',
    brief:
      'The X15 Efficiency Series redefines heavy-duty diesel performance with up to 7% fuel savings over the previous generation \u2014 achieved through advanced combustion modeling, integrated turbo-compounding, and a fully digital engine-management architecture.',
    phases: [
      {
        title: 'Research & Discovery',
        description:
          'Conducted CFD simulations and dyno testing across 200+ combustion chamber geometries to optimize thermal efficiency without increasing NOx.',
      },
      {
        title: 'Architecture & Development',
        description:
          'Designed an integrated turbo-compound waste-heat recovery system paired with a new high-pressure common-rail fuel system and digital twin calibration.',
      },
      {
        title: 'Deployment & Optimization',
        description:
          'Validated across 2M+ miles of field testing with OEM partners before volume production launch.',
      },
    ],
    solution:
      'The production X15 pairs a variable-geometry turbocharger with a waste-heat recovery turbine, feeding recovered energy back into the crankshaft. A digital-twin calibration workflow ensures every engine leaves the factory tuned to within 0.5% of its optimal efficiency map.',
  },
  {
    slug: 'guidanz',
    title: 'Guidanz\u00ae Fast Track Repair',
    year: '2023',
    category: 'Service Tools',
    description: 'Accelerated diagnostics for minimized truck downtime',
    image: '/images/technician-work.jpg',
    client: 'Cummins Inc.',
    service: 'Service Tools',
    location: 'Columbus, Indiana',
    brief:
      'Guidanz\u00ae Fast Track Repair provides step-by-step guided diagnostics to service technicians, dramatically reducing the expertise barrier and cutting average repair time by half for the most common fault codes.',
    phases: [
      {
        title: 'Research & Discovery',
        description:
          'Analyzed the top 100 most frequent fault codes and their repair procedures, interviewing master technicians to capture tribal knowledge.',
      },
      {
        title: 'Architecture & Development',
        description:
          'Built an interactive decision-tree engine with embedded wiring diagrams, torque specs, and video tutorials accessible from any browser.',
      },
      {
        title: 'Deployment & Optimization',
        description:
          'Deployed across the Cummins Care dealer network with telemetry tracking completion rates and time-to-fix improvements per fault code.',
      },
    ],
    solution:
      'A browser-based guided-repair tool walks technicians through fault isolation using adaptive decision trees. Each step includes rich media, wiring overlays, and parts-ordering links \u2014 cutting first-visit fix rates by 48% and reducing average repair time from 4.2 hours to 2.1 hours.',
  },
]

export default function SingleProject() {
  const { slug } = useParams<{ slug: string }>()
  const project = PROJECTS.find((p) => p.slug === slug)

  if (!project) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center bg-neutral-950 px-6 text-center text-white">
        <h1 className="text-4xl font-bold">Project not found</h1>
        <p className="mt-4 text-neutral-400">
          The project you're looking for doesn't exist.
        </p>
        <Link
          to="/projects"
          className="mt-8 inline-flex items-center gap-2 rounded-full bg-white px-6 py-3 text-sm font-medium text-neutral-900 transition hover:bg-neutral-200"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Projects
        </Link>
      </main>
    )
  }

  const related = PROJECTS.filter((p) => p.slug !== slug).slice(0, 3)

  return (
    <main className="bg-neutral-950 text-white">
      {/* ── Hero ── */}
      <section className="pt-32 pb-20 px-6 lg:px-12">
        <div className="mx-auto max-w-5xl">
          <Reveal>
            <Link
              to="/projects"
              className="mb-8 inline-flex items-center gap-2 text-sm text-neutral-400 transition hover:text-white"
            >
              <ArrowLeft className="h-4 w-4" />
              All Projects
            </Link>
          </Reveal>

          <Reveal delay={0.05}>
            <span className="inline-block rounded-full border border-white/10 bg-white/5 px-4 py-1.5 text-xs uppercase tracking-widest text-neutral-400">
              {project.category}
            </span>
          </Reveal>

          <Reveal delay={0.1}>
            <h1 className="mt-6 text-4xl font-bold tracking-tight sm:text-5xl lg:text-6xl">
              {project.title}
            </h1>
          </Reveal>

          <Reveal delay={0.15}>
            <p className="mt-6 max-w-2xl text-lg text-neutral-400">
              {project.description}
            </p>
          </Reveal>
        </div>
      </section>

      {/* ── Hero Image Banner ── */}
      <Reveal>
        <div className="mx-6 max-w-6xl overflow-hidden rounded-2xl lg:mx-auto">
          <img
            src={project.image}
            alt={project.title}
            className="aspect-[21/9] w-full object-cover"
          />
        </div>
      </Reveal>

      {/* ── Meta Row ── */}
      <section className="px-6 py-20 lg:px-12">
        <div className="mx-auto grid max-w-5xl grid-cols-2 gap-8 sm:grid-cols-4">
          {([
            ['Client', project.client],
            ['Service', project.service],
            ['Year', project.year],
            ['Location', project.location],
          ] as const).map(([label, value], i) => (
            <Reveal key={label} delay={i * 0.08}>
              <div>
                <p className="text-xs uppercase tracking-widest text-neutral-500">
                  {label}
                </p>
                <p className="mt-2 text-sm font-medium">{value}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      <div className="mx-auto max-w-5xl border-t border-white/5" />

      {/* ── Project Brief ── */}
      <section className="px-6 py-20 lg:px-12">
        <div className="mx-auto max-w-5xl">
          <Reveal>
            <h2 className="text-2xl font-semibold">Project Brief</h2>
          </Reveal>
          <Reveal delay={0.1}>
            <p className="mt-6 max-w-3xl text-neutral-400 leading-relaxed">
              {project.brief}
            </p>
          </Reveal>
        </div>
      </section>

      {/* ── Phases ── */}
      <section className="px-6 pb-20 lg:px-12">
        <div className="mx-auto grid max-w-5xl gap-6 sm:grid-cols-3">
          {project.phases.map((phase, i) => (
            <Reveal key={phase.title} delay={i * 0.1}>
              <div className="rounded-xl border border-white/5 bg-white/[0.02] p-6 transition-all hover:bg-white/[0.05] hover:border-white/10">
                <span className="text-xs font-medium uppercase tracking-widest text-neutral-500">
                  Phase {i + 1}
                </span>
                <h3 className="mt-3 text-lg font-semibold">{phase.title}</h3>
                <p className="mt-3 text-sm leading-relaxed text-neutral-400">
                  {phase.description}
                </p>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      <div className="mx-auto max-w-5xl border-t border-white/5" />

      {/* ── Solution ── */}
      <section className="px-6 py-20 lg:px-12">
        <div className="mx-auto max-w-5xl">
          <Reveal>
            <h2 className="text-2xl font-semibold">The Solution</h2>
          </Reveal>
          <Reveal delay={0.1}>
            <p className="mt-6 max-w-3xl text-neutral-400 leading-relaxed">
              {project.solution}
            </p>
          </Reveal>
        </div>
      </section>

      {/* ── Related Projects with Images ── */}
      <section className="px-6 pb-32 lg:px-12">
        <div className="mx-auto max-w-5xl">
          <Reveal>
            <h2 className="mb-10 text-2xl font-semibold">Related Projects</h2>
          </Reveal>

          <div className="grid gap-6 sm:grid-cols-3">
            {related.map((p, i) => (
              <Reveal key={p.slug} delay={i * 0.08}>
                <Link
                  to={`/projects/${p.slug}`}
                  className="group relative block overflow-hidden rounded-xl"
                >
                  <div className="aspect-[4/3] w-full overflow-hidden">
                    <img
                      src={p.image}
                      alt={p.title}
                      className={cn(
                        'h-full w-full object-cover transition-transform duration-700 group-hover:scale-110',
                      )}
                    />
                  </div>
                  <div className="absolute inset-0 flex flex-col justify-end bg-gradient-to-t from-black/80 via-black/30 to-transparent p-5">
                    <span className="mb-1.5 inline-block w-fit rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] font-medium backdrop-blur-sm">
                      {p.year}
                    </span>
                    <h3 className="text-base font-semibold">{p.title}</h3>
                    <p className="mt-0.5 text-xs text-neutral-300">
                      {p.category}
                    </p>
                    <span className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-white opacity-0 transition-all duration-300 group-hover:opacity-100 group-hover:translate-x-1">
                      View Project <ArrowRight className="h-3 w-3" />
                    </span>
                  </div>
                </Link>
              </Reveal>
            ))}
          </div>
        </div>
      </section>
    </main>
  )
}
