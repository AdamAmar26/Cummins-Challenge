/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import path from 'path'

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
        theme_color: '#000000',
        background_color: '#FFFFFF',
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
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          'vendor-react': ['react', 'react-dom', 'react-router-dom'],
          'vendor-motion': ['framer-motion'],
          'vendor-radix': [
            '@radix-ui/react-dropdown-menu',
            '@radix-ui/react-collapsible',
            '@radix-ui/react-select',
            '@radix-ui/react-tabs',
            '@radix-ui/react-avatar',
            '@radix-ui/react-dialog',
            '@radix-ui/react-progress',
            '@radix-ui/react-separator',
            '@radix-ui/react-scroll-area',
          ],
        },
      },
    },
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    css: true,
  },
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
