import { Mail, Phone, MapPin, Clock } from 'lucide-react'
import { Reveal } from '@/components/public/Reveal'

export default function Contact() {
  return (
    <main className="bg-neutral-950 text-white">
      {/* ── Hero ── */}
      <section className="pt-32 pb-20 px-6 lg:px-12">
        <div className="mx-auto max-w-5xl text-center">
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
                <MapPin className="mt-1 h-5 w-5 shrink-0 text-neutral-500" />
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
                <Clock className="mt-1 h-5 w-5 shrink-0 text-neutral-500" />
                <div>
                  <h3 className="text-sm font-semibold uppercase tracking-widest text-neutral-300">
                    Opening Hours
                  </h3>
                  <p className="mt-2 text-neutral-400">
                    Monday – Friday: 8:00 AM – 5:00 PM EST
                    <br />
                    Saturday: Closed
                    <br />
                    Sunday: Closed
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-4">
                <Mail className="mt-1 h-5 w-5 shrink-0 text-neutral-500" />
                <div>
                  <h3 className="text-sm font-semibold uppercase tracking-widest text-neutral-300">
                    Email
                  </h3>
                  <p className="mt-2 text-neutral-400">service@cummins.com</p>
                </div>
              </div>

              <div className="flex items-start gap-4">
                <Phone className="mt-1 h-5 w-5 shrink-0 text-neutral-500" />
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
              className="space-y-6 rounded-2xl border border-white/5 bg-white/[0.02] p-8"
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
                  className="w-full rounded-lg border border-white/10 bg-white/5 px-4 py-3 text-sm text-white placeholder-neutral-500 outline-none transition focus:border-white/20 focus:ring-1 focus:ring-white/20"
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
                  className="w-full rounded-lg border border-white/10 bg-white/5 px-4 py-3 text-sm text-white placeholder-neutral-500 outline-none transition focus:border-white/20 focus:ring-1 focus:ring-white/20"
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
                  placeholder="How can we help?"
                  className="w-full resize-none rounded-lg border border-white/10 bg-white/5 px-4 py-3 text-sm text-white placeholder-neutral-500 outline-none transition focus:border-white/20 focus:ring-1 focus:ring-white/20"
                />
              </div>

              <button
                type="submit"
                className="w-full rounded-lg bg-white px-6 py-3 text-sm font-medium text-neutral-900 transition hover:bg-neutral-200"
              >
                Send Message
              </button>
            </form>
          </Reveal>
        </div>
      </section>

      {/* ── Map Placeholder ── */}
      <Reveal>
        <section className="mx-6 mb-24 flex items-center justify-center rounded-2xl bg-gradient-to-br from-neutral-800 to-neutral-900 py-32 lg:mx-12">
          <div className="text-center">
            <MapPin className="mx-auto mb-4 h-8 w-8 text-neutral-500" />
            <p className="text-lg font-semibold text-neutral-300">
              Cummins Global Headquarters
            </p>
            <p className="mt-1 text-sm text-neutral-500">
              Columbus, Indiana
            </p>
          </div>
        </section>
      </Reveal>
    </main>
  )
}
