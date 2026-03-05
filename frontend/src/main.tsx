import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App'
import { AuthProvider } from './context/AuthContext'
import './index.css'

// Ping the backend immediately on app load so Render's free-tier instance
// wakes up before the user finishes logging in (cold start takes ~50s).
const backendUrl = import.meta.env.VITE_BACKEND_URL
if (backendUrl) {
  fetch(`${backendUrl}/health`, { signal: AbortSignal.timeout(60_000) }).catch(() => {})
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <AuthProvider>
        <App />
      </AuthProvider>
    </BrowserRouter>
  </React.StrictMode>,
)
