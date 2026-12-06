// main.jsx — entry point: mounts <App/> inside <div id="root"> with the router.
import React from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { getUiLang } from './i18n.js'
import App from './App.jsx'
import './styles.css'

document.documentElement.lang = getUiLang() // Hindi UI → screen readers use Hindi voice
createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </React.StrictMode>,
)

// PWA: register the offline service worker in production builds only (dev server stays simple).
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}))
}
