/**
 * Single source of truth for the backend API base URL.
 * Vite bakes env at build time; Vercel may have built with an old Render URL.
 * We override any onrender.com URL to localhost so the deployed app works with local backend.
 */
const raw =
  import.meta.env.VITE_BACKEND_URL ?? import.meta.env.VITE_API_URL ?? ''

export const BACKEND_BASE_URL =
  raw.includes('onrender.com') ? 'http://localhost:8000' : (raw || '')

export const BACKEND_WS_URL = BACKEND_BASE_URL
  ? BACKEND_BASE_URL.replace(/^http/, 'ws')
  : `${window.location.protocol === 'https:' ? 'wss' : 'ws'}://${window.location.host}`
