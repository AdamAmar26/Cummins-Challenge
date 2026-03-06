/**
 * Single source of truth for the backend API base URL.
 *
 * Local dev (Vite):  VITE_BACKEND_URL is empty  →  requests are relative
 *   → Vite dev-server proxy forwards them to http://127.0.0.1:8000
 *   → avoids IPv6 and CORS issues on macOS
 *
 * Vercel production: VITE_BACKEND_URL or VITE_API_URL should be
 *   "http://localhost:8000" so the browser calls the local backend directly.
 *   If neither is set, we default to localhost:8000 in production because
 *   the architecture requires a local Ollama-backed backend.
 */
const raw =
  import.meta.env.VITE_BACKEND_URL ?? import.meta.env.VITE_API_URL ?? ''

function resolveBaseUrl(): string {
  if (raw.includes('onrender.com')) return 'http://localhost:8000'
  if (raw) return raw

  // No env var set: in dev mode use empty string (Vite proxy handles it),
  // in production default to localhost:8000 (local backend is required).
  return import.meta.env.DEV ? '' : 'http://localhost:8000'
}

export const BACKEND_BASE_URL = resolveBaseUrl()

export const BACKEND_WS_URL = BACKEND_BASE_URL
  ? BACKEND_BASE_URL.replace(/^http/, 'ws')
  : `${window.location.protocol === 'https:' ? 'wss' : 'ws'}://${window.location.host}`
