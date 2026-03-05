import { Link } from 'react-router-dom'
import { ArrowUpRight } from 'lucide-react'

const FOOTER_NAV = [
  {
    title: 'Platform',
    links: [
      { label: 'AI Triage Engine', to: '/projects/ai-triage' },
      { label: 'Connected Diagnostics', to: '/projects/connected-diagnostics' },
      { label: 'Field Service App', to: '/projects/field-service' },
      { label: 'Predictive Maintenance', to: '/projects/predictive-maintenance' },
    ],
  },
  {
    title: 'Company',
    links: [
      { label: 'About Cummins', to: '/about' },
      { label: 'Our Services', to: '/services' },
      { label: 'Projects', to: '/projects' },
      { label: 'Contact', to: '/contact' },
    ],
  },
  {
    title: 'Resources',
    links: [
      { label: 'Cummins.com', to: 'https://www.cummins.com', external: true },
      { label: 'Connected Solutions', to: 'https://www.cummins.com/parts-and-service/digital-products-and-services/connected-solutions', external: true },
      { label: 'Careers', to: 'https://www.cummins.com/careers', external: true },
      { label: 'Investor Relations', to: 'https://investor.cummins.com', external: true },
    ],
  },
]

export function PublicFooter() {
  return (
    <footer className="bg-neutral-950 text-white" role="contentinfo">
      {/* CTA band with background image */}
      <div className="relative border-b border-white/5 overflow-hidden">
        <div className="absolute inset-0">
          <img
            src="/images/hero-digital.jpg"
            alt=""
            className="h-full w-full object-cover opacity-10"
          />
        </div>
        <div className="relative max-w-7xl mx-auto px-6 lg:px-10 py-16 lg:py-24 flex flex-col lg:flex-row items-start lg:items-end justify-between gap-8">
          <div>
            <p className="text-sm font-medium uppercase tracking-[0.2em] text-white/40 mb-3">Ready to get started?</p>
            <h2 className="text-3xl lg:text-5xl font-bold leading-tight max-w-lg">
              Power your field service with AI intelligence.
            </h2>
          </div>
          <Link
            to="/login"
            className="inline-flex items-center gap-2 px-8 py-4 bg-cummins-red text-white font-semibold rounded-md hover:bg-red-700 transition-all hover:shadow-lg hover:shadow-red-900/25 flex-shrink-0"
          >
            Launch Platform
            <ArrowUpRight className="h-5 w-5" />
          </Link>
        </div>
      </div>

      {/* Nav columns */}
      <div className="max-w-7xl mx-auto px-6 lg:px-10 py-16">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-10">
          {/* Brand column */}
          <div className="col-span-2 lg:col-span-1">
            <div className="flex items-center gap-3 mb-5">
              <div className="w-8 h-8 bg-cummins-red rounded-sm flex items-center justify-center">
                <span className="text-white font-black text-base leading-none">C</span>
              </div>
              <span className="text-lg font-bold tracking-tight">CumminsTech</span>
            </div>
            <p className="text-sm text-white/50 leading-relaxed max-w-xs">
              AI-powered service engineering platform built for Cummins field technicians and supervisors. Predictive diagnostics, intelligent triage, and real-time escalation.
            </p>
          </div>

          {FOOTER_NAV.map(group => (
            <div key={group.title}>
              <h3 className="text-xs font-semibold uppercase tracking-[0.15em] text-white/40 mb-4">{group.title}</h3>
              <ul className="space-y-3">
                {group.links.map(link => (
                  <li key={link.label}>
                    {'external' in link && link.external ? (
                      <a
                        href={link.to}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-sm text-white/60 hover:text-white transition-colors inline-flex items-center gap-1"
                      >
                        {link.label}
                        <ArrowUpRight className="h-3 w-3" />
                      </a>
                    ) : (
                      <Link to={link.to} className="text-sm text-white/60 hover:text-white transition-colors">
                        {link.label}
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>

      {/* Bottom bar */}
      <div className="border-t border-white/5">
        <div className="max-w-7xl mx-auto px-6 lg:px-10 py-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <p className="text-xs text-white/30">
            &copy; {new Date().getFullYear()} Cummins Inc. All rights reserved. Xtern Service Engineering Challenge.
          </p>
          <div className="flex items-center gap-6">
            <a href="https://www.cummins.com/privacy-and-legal" target="_blank" rel="noopener noreferrer" className="text-xs text-white/30 hover:text-white/60 transition-colors">
              Privacy
            </a>
            <a href="https://www.cummins.com/privacy-and-legal" target="_blank" rel="noopener noreferrer" className="text-xs text-white/30 hover:text-white/60 transition-colors">
              Terms
            </a>
          </div>
        </div>
      </div>
    </footer>
  )
}
