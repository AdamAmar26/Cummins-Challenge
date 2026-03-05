import { Link } from 'react-router-dom'
import { Home, Mail } from 'lucide-react'
import { Reveal } from '@/components/public/Reveal'

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-neutral-950 px-6 text-center text-white">
      <Reveal>
        <p className="text-8xl font-black text-primary">404</p>
      </Reveal>

      <Reveal delay={0.1}>
        <h1 className="mt-6 text-3xl font-bold tracking-tight sm:text-4xl">
          Page Not Found
        </h1>
      </Reveal>

      <Reveal delay={0.2}>
        <p className="mt-4 max-w-md text-neutral-400">
          The page you're looking for doesn't exist or has been moved.
        </p>
      </Reveal>

      <Reveal delay={0.3}>
        <div className="mt-10 flex flex-wrap items-center justify-center gap-4">
          <Link
            to="/"
            className="inline-flex items-center gap-2 rounded-full bg-white px-6 py-3 text-sm font-medium text-neutral-900 transition hover:bg-neutral-200"
          >
            <Home className="h-4 w-4" />
            Go Home
          </Link>

          <Link
            to="/contact"
            className="inline-flex items-center gap-2 rounded-full border border-white/10 px-6 py-3 text-sm font-medium text-white transition hover:bg-white/5"
          >
            <Mail className="h-4 w-4" />
            Contact Us
          </Link>
        </div>
      </Reveal>
    </main>
  )
}
