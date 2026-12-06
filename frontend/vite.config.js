// vite.config.js — build tool settings for the React app.
// WHY the proxy: in development React runs on :5173 and FastAPI on :8080. The proxy
// forwards /api calls to FastAPI so the code can always call "/api/..." (same as in
// production, where FastAPI serves the built app itself — no CORS, no hard-coded URLs).
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Writes dist/precache.json = every built JS/CSS file, so the offline service worker (public/sw.js)
// can download ALL pages (including lazy-loaded ones like the 3D Lab) on the first visit.
const precacheList = () => ({
  name: 'vidya-precache-list',
  generateBundle(_opts, bundle) {
    const files = Object.keys(bundle).filter((f) => /\.(js|css)$/.test(f)).map((f) => `/${f}`)
    this.emitFile({ type: 'asset', fileName: 'precache.json', source: JSON.stringify(files) })
  },
})

export default defineConfig({
  plugins: [react(), precacheList()],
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
