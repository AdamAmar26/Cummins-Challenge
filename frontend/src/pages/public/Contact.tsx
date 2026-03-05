import { Mail, Phone, MapPin, Clock, ArrowRight } from 'lucide-react'
import { Reveal } from '@/components/public/Reveal'
import { cn } from '@/lib/utils'

export default function Contact() {
  return (
    <main className="bg-neutral-950 text-white">
      {/* ── Hero with Background ── */}
      <section className="relative pt-32 pb-20 px-6 lg:px-12 overflow-hidden">
        <div className="absolute inset-0">
          <img
            src="/images/office-modern.jpg"
            alt="Modern office environment"
            className="h-full w-full object-cover opacity-30"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-neutral-950/80 to-neutral-950" />
        </div>
        <div className="relative mx-auto max-w-5xl text-center">
          <Reveal>
            <span className="inline-block rounded-full border border-white/10 bg-white/5 px-4 py-1.5 text-xs uppercase tracking-widest text-neutral-400">
              Contact Us
            </span>
          </Reveal>

          <Reveal delay={0.1}>
            <h1 className="mt-6 text-4xl font-bold tracking-tight sm:text-5xl lg:text-6xl">
              Get in Touch With Us
            </h1>
          </Reveal>

          <Reveal delay={0.2}>
            <p className="mx-auto mt-6 max-w-2xl text-lg text-neutral-400">
              Whether you have a question about our products, services, or
              partnership opportunities — our team is ready to collaborate.
            </p>
          </Reveal>
        </div>
      </section>

      {/* ── Contact Details + Form ── */}
      <section className="px-6 pb-24 lg:px-12">
        <div className="mx-auto grid max-w-5xl gap-12 lg:grid-cols-2">
          {/* Left — Info */}
          <Reveal>
            <div className="space-y-10">
              <div className="flex items-start gap-4">
                <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-lg bg-white/5">
                  <MapPin className="h-5 w-5 text-cummins-red" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold uppercase tracking-widest text-neutral-300">
                    Address
                  </h3>
                  <p className="mt-2 text-neutral-400">
                    500 Jackson Street
                    <br />
                    Columbus, IN 47201
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-4">
                <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-lg bg-white/5">
                  <Clock className="h-5 w-5 text-cummins-red" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold uppercase tracking-widest text-neutral-300">
                    Opening Hours
                  </h3>
                  <p className="mt-2 text-neutral-400">
                    Monday – Friday: 8:00 AM – 5:00 PM EST
                    <br />
                    Saturday &amp; Sunday: Closed
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-4">
                <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-lg bg-white/5">
                  <Mail className="h-5 w-5 text-cummins-red" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold uppercase tracking-widest text-neutral-300">
                    Email
                  </h3>
                  <p className="mt-2 text-neutral-400">service@cummins.com</p>
                </div>
              </div>

              <div className="flex items-start gap-4">
                <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-lg bg-white/5">
                  <Phone className="h-5 w-5 text-cummins-red" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold uppercase tracking-widest text-neutral-300">
                    Phone
                  </h3>
                  <p className="mt-2 text-neutral-400">(812) 377-5000</p>
                </div>
              </div>
            </div>
          </Reveal>

          {/* Right — Form */}
          <Reveal delay={0.15}>
            <form
              onSubmit={(e) => e.preventDefault()}
              className="space-y-6 rounded-2xl border border-white/5 bg-white/[0.02] p-8 backdrop-blur-sm"
            >
              <div>
                <label
                  htmlFor="name"
                  className="mb-2 block text-xs font-medium uppercase tracking-widest text-neutral-400"
                >
                  Name
                </label>
                <input
                  id="name"
                  type="text"
                  placeholder="Your full name"
                  className={cn(
                    'w-full rounded-lg border border-white/10 bg-white/5 px-4 py-3 text-sm text-white',
                    'placeholder-neutral-500 outline-none transition',
                    'focus:border-cummins-red/50 focus:ring-1 focus:ring-cummins-red/50',
                  )}
                />
              </div>

              <div>
                <label
                  htmlFor="email"
                  className="mb-2 block text-xs font-medium uppercase tracking-widest text-neutral-400"
                >
                  Email
                </label>
                <input
                  id="email"
                  type="email"
                  placeholder="you@company.com"
                  className={cn(
                    'w-full rounded-lg border border-white/10 bg-white/5 px-4 py-3 text-sm text-white',
                    'placeholder-neutral-500 outline-none transition',
                    'focus:border-cummins-red/50 focus:ring-1 focus:ring-cummins-red/50',
                  )}
                />
              </div>

              <div>
                <label
                  htmlFor="subject"
                  className="mb-2 block text-xs font-medium uppercase tracking-widest text-neutral-400"
                >
                  Subject
                </label>
                <input
                  id="subject"
                  type="text"
                  placeholder="How can we help?"
                  className={cn(
                    'w-full rounded-lg border border-white/10 bg-white/5 px-4 py-3 text-sm text-white',
                    'placeholder-neutral-500 outline-none transition',
                    'focus:border-cummins-red/50 focus:ring-1 focus:ring-cummins-red/50',
                  )}
                />
              </div>

              <div>
                <label
                  htmlFor="message"
                  className="mb-2 block text-xs font-medium uppercase tracking-widest text-neutral-400"
                >
                  Message
                </label>
                <textarea
                  id="message"
                  rows={5}
                  placeholder="Tell us about your project or question..."
                  className={cn(
                    'w-full resize-none rounded-lg border border-white/10 bg-white/5 px-4 py-3 text-sm text-white',
                    'placeholder-neutral-500 outline-none transition',
                    'focus:border-cummins-red/50 focus:ring-1 focus:ring-cummins-red/50',
                  )}
                />
              </div>

              <button
                type="submit"
                className={cn(
                  'w-full rounded-lg px-6 py-3 text-sm font-semibold transition-all',
                  'bg-cummins-red text-white hover:bg-red-700',
                  'hover:shadow-lg hover:shadow-red-900/25',
                  'inline-flex items-center justify-center gap-2',
                )}
              >
                Send Message
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>
          </Reveal>
        </div>
      </section>

      {/* ── Map / HQ Section ── */}
      <Reveal>
        <section className="mx-6 mb-24 overflow-hidden rounded-2xl lg:mx-12">
          <div className="relative">
            <img
              src="/images/corporate-building.jpg"
              alt="Cummins Global Headquarters, Columbus, Indiana"
              className="w-full h-[400px] object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent flex items-end">
              <div className="p-8 lg:p-12">
                <div className="flex items-center gap-3 mb-3">
                  <MapPin className="h-5 w-5 text-cummins-red" />
                  <span className="text-sm font-semibold uppercase tracking-widest text-white/70">
                    Headquarters
                  </span>
                </div>
                <p className="text-2xl font-bold text-white">
                  Cummins Global Headquarters
                </p>
                <p className="mt-2 text-neutral-300">
                  500 Jackson Street, Columbus, Indiana 47201
                </p>
                <p className="mt-1 text-sm text-neutral-400">
                  Designed by Kevin Roche &mdash; Est. 1983 &mdash; Renovated 2024 by HOK
                </p>
              </div>
            </div>
          </div>
        </section>
      </Reveal>
    </main>
  )
}
