import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App'
import { AuthProvider } from './context/AuthContext'
import './index.css'

import { BACKEND_BASE_URL } from './lib/backendUrl'

// Ping the local backend on app load to warm it up.
if (BACKEND_BASE_URL) {
  fetch(`${BACKEND_BASE_URL}/health`, { signal: AbortSignal.timeout(5_000) }).catch(() => {})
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
