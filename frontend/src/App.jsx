// App.jsx — the frame around every page: header, navigation, AI-status badge,
// footer, consent notice, and the list of routes (which URL shows which page).
// Heavy pages (3D) are lazy-loaded so the home page opens fast on slow internet.
import { lazy, Suspense, useEffect, useState } from 'react'
import { NavLink, Route, Routes, Link } from 'react-router-dom'
import { api } from './api.js'
import { giveConsent, hasConsent } from './progress.js'
import { isLowData, setLowData } from './settings.js'
import { setUiLang, useUiLang } from './i18n.js'
import Home from './pages/Home.jsx'
import NotFound from './pages/NotFound.jsx'
import { Privacy, Terms } from './pages/Legal.jsx'

const VideoPage = lazy(() => import('./pages/VideoPage.jsx'))
const LessonPage = lazy(() => import('./pages/LessonPage.jsx'))
const NidanPage = lazy(() => import('./pages/NidanPage.jsx'))
const Dashboard = lazy(() => import('./pages/Dashboard.jsx'))
const ProgressPage = lazy(() => import('./pages/ProgressPage.jsx'))
const LabPage = lazy(() => import('./pages/LabPage.jsx'))
const LearnPage = lazy(() => import('./pages/LearnPage.jsx'))
const MapPage = lazy(() => import('./pages/MapPage.jsx'))

function StatusBadge() {
  // Shows judges/users whether real Gemini is connected or the app is in demo mode.
  const { t } = useUiLang()
  const [health, setHealth] = useState(null)
  useEffect(() => {
    api.health().then(setHealth).catch(() => setHealth({ status: 'down' }))
  }, [])
  if (!health) return <span className="badge">…</span>
  if (health.status !== 'ok') return <span className="badge badge-bad">{t('badge.offline')}</span>
  if (health.demo_mode) return <span className="badge badge-warn" title="No AI key configured — sample data only">{t('badge.sample')}</span>
  // Honest status: which model is primary and whether a backup exists.
  const label = health.gemini || health.backup ? t('badge.ai_on') : t('badge.ai_off')
  return (
    <span className="badge badge-ok" title={`${health.ai_backend} · ${health.model}${health.backup ? ` · backup: ${health.backup}` : ''} · ${health.storage}`}>
      {label}
    </span>
  )
}

function LowDataToggle() {
  // Saves mobile data: videos load on tap, no thumbnails, lighter 3D. Remembered in this browser.
  const { t } = useUiLang()
  const [on, setOn] = useState(isLowData)
  return (
    <button className={`badge lowdata ${on ? 'badge-ok' : ''}`} aria-pressed={on}
      title="Low-data mode: videos load only on tap, lighter 3D"
      onClick={() => { setLowData(!on); setOn(!on) }}>
      📶 {on ? t('data.on') : t('data.off')}
    </button>
  )
}

function LangToggle() {
  // EN ⇄ हिं: switches the app's buttons and menus (notes language is chosen separately per lesson).
  const { lang } = useUiLang()
  return (
    <button className="badge lang-toggle" aria-label={lang === 'hi' ? 'Switch to English' : 'हिंदी में बदलें'}
      onClick={() => setUiLang(lang === 'hi' ? 'en' : 'hi')}>
      {lang === 'hi' ? 'EN' : 'हिं'}
    </button>
  )
}

function ConsentBanner() {
  // We set no cookies and no trackers; we only keep quiz progress in this browser.
  const [show, setShow] = useState(() => !hasConsent())
  if (!show) return null
  return (
    <div className="consent" role="dialog" aria-label="Storage notice">
      <p>
        VIDYA uses no cookies or trackers. Your quiz progress is saved only in this browser. Videos and photos you
        submit are sent to Google Gemini for analysis. <Link to="/privacy">Privacy policy</Link>
      </p>
      <button className="btn btn-primary" onClick={() => { giveConsent(); setShow(false) }}>
        OK, got it
      </button>
    </div>
  )
}

export default function App() {
  const { t } = useUiLang()
  return (
    <div className="app">
      <header className="header">
        <Link to="/" className="brand" aria-label="VIDYA home">
          {/* Kanak's KP orbit watermark: drop logo-mark.svg into frontend/public to show it. */}
          <img src="/logo-mark.svg" alt="" className="brand-mark" onError={(e) => { e.currentTarget.style.display = 'none' }} />
          <span className="brand-name">VIDYA</span>
          <span className="brand-tag">Smart Education</span>
        </Link>
        <nav className="nav" aria-label="Main">
          {/* Short, plain names — the same words as the Home tiles, so nothing needs explaining. */}
          <NavLink to="/" end>{t('nav.home')}</NavLink>
          <NavLink to="/learn">{t('nav.study')}</NavLink>
          <NavLink to="/video">{t('nav.video')}</NavLink>
          <NavLink to="/lab">{t('nav.lab')}</NavLink>
          <NavLink to="/map">{t('nav.map')}</NavLink>
          <NavLink to="/progress">{t('nav.revise')}</NavLink>
          <NavLink to="/nidan">{t('nav.teacher')}</NavLink>
        </nav>
        <LangToggle />
        <LowDataToggle />
        <StatusBadge />
      </header>

      <main className="main">
        <Suspense fallback={<div className="loading-page"><div className="spinner" /> Loading…</div>}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/video" element={<VideoPage />} />
            <Route path="/lesson/:id" element={<LessonPage />} />
            <Route path="/lab" element={<LabPage />} />
            <Route path="/learn" element={<LearnPage />} />
            <Route path="/map" element={<MapPage />} />
            <Route path="/nidan" element={<NidanPage />} />
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/progress" element={<ProgressPage />} />
            <Route path="/privacy" element={<Privacy />} />
            <Route path="/terms" element={<Terms />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </main>

      <footer className="footer">
        <span>VIDYA · Google Elite Hackathon 2026 · Powered by Gemini on Google Cloud</span>
        <span>
          <Link to="/privacy">Privacy</Link> · <Link to="/terms">Terms</Link>
        </span>
      </footer>
      <ConsentBanner />
    </div>
  )
}
