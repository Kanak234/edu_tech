// vite.config.js — build tool settings for the React app.
// WHY the proxy: in development React runs on :5173 and FastAPI on :8080. The proxy
// forwards /api calls to FastAPI so the code can always call "/api/..." (same as in
// production, where FastAPI serves the built app itself — no CORS, no hard-coded URLs).
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://localhost:8080',
      '/sitemap.xml': 'http://localhost:8080',
      '/robots.txt': 'http://localhost:8080',
    },
  },
  build: {
    outDir: 'dist',
    // three.js is big; put it in its own file so the first page loads faster.
    rollupOptions: { output: { manualChunks: (id) => (id.includes('node_modules/three') ? 'three' : undefined) } },
    chunkSizeWarningLimit: 900,
  },
})
