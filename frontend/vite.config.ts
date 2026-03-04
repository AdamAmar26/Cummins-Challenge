import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.ico', 'icons/*.png'],
      manifest: {
        name: 'CumminsTech AI — Field Service',
        short_name: 'CumminsTech',
        description: 'AI-assisted field service engineering workflow for Cummins diesel engines',
        theme_color: '#1e3a5f',
        background_color: '#0f172a',
        display: 'standalone',
        orientation: 'portrait',
        start_url: '/',
        icons: [
          {
            src: '/icons/icon-192.png',
            sizes: '192x192',
            type: 'image/png',
          },
          {
            src: '/icons/icon-512.png',
            sizes: '512x512',
            type: 'image/png',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
        navigateFallback: 'index.html',
        runtimeCaching: [
          {
            // Match proxied API calls in dev (via Vite proxy) and direct calls in prod.
            // The pattern covers /tickets, /approval, /logs, /kpis, /health, /workflow, /agent, /sync, /knowledge
            urlPattern: /\/(tickets|approval|logs|kpis|health|workflow|agent|sync|knowledge)(\/|$|\?)/i,
            handler: 'NetworkFirst',
            options: {
              cacheName: 'api-cache',
              expiration: { maxEntries: 100, maxAgeSeconds: 86400 },
              networkTimeoutSeconds: 10,
            },
          },
        ],
      },
    }),
  ],
  server: {
    port: 5173,
    proxy: {
      // Proxy all backend REST routes through Vite to avoid IPv6/CORS issues.
      // Covers: health, tickets, approval, logs, kpis, sync,
      //         workflow (POST /workflow/run), workflows (GET /workflows/{id}/...),
      //         agent, analytics, knowledge, frontend-errors, demo, admin
      '^/(health|tickets|approval|logs|kpis|sync|workflow|workflows|agent|analytics|knowledge|frontend-errors|demo|admin)': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,
      },
      // WebSocket proxy
      '/ws': {
        target: 'ws://127.0.0.1:8000',
        ws: true,
        changeOrigin: true,
      },
    },
  },
})
