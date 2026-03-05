import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App'
import { AuthProvider } from './context/AuthContext'
import './index.css'

// Ping the local backend on app load to warm it up.
// If not running, the useBackendStatus hook will show a banner.
const backendUrl = import.meta.env.VITE_BACKEND_URL
if (backendUrl) {
  fetch(`${backendUrl}/health`, { signal: AbortSignal.timeout(5_000) }).catch(() => {})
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
