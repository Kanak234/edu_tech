// App.jsx — the frame around every page: header, navigation, AI-status badge,
// footer, consent notice, and the list of routes (which URL shows which page).
// Heavy pages (3D) are lazy-loaded so the home page opens fast on slow internet.
import { lazy, Suspense, useEffect, useState } from 'react'
import { NavLink, Route, Routes, Link, Navigate, useLocation } from 'react-router-dom'
import { api } from './api.js'
import { giveConsent, hasConsent } from './progress.js'
import { isLowData, setLowData } from './settings.js'
import { setUiLang, useUiLang } from './i18n.js'
import Home from './pages/Home.jsx'
import NotFound from './pages/NotFound.jsx'
import { Privacy, Terms } from './pages/Legal.jsx'
// Login with roles (student / teacher / bina account) — see auth.js + components/LoginGate.jsx
import AdminPage from './pages/AdminPage.jsx'
import { ChangePassword } from './components/ChangePassword.jsx'
import LoginGate from './components/LoginGate.jsx'
import { logout, useSession } from './auth.js'

const LessonPage = lazy(() => import('./pages/LessonPage.jsx'))
const NidanPage = lazy(() => import('./pages/NidanPage.jsx'))
const Dashboard = lazy(() => import('./pages/Dashboard.jsx'))
const LabPage = lazy(() => import('./pages/LabPage.jsx'))
const LearnPage = lazy(() => import('./pages/LearnPage.jsx'))
const MapPage = lazy(() => import('./pages/MapPage.jsx'))
const PyqPage = lazy(() => import('./pages/PyqPage.jsx'))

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
    <span className="badge badge-ok" title={health.backup ? 'Gemini with Nemotron backup' : 'Gemini'}>
      {label}
    </span>
  )
}

function LowDataToggle() {
  // Saves mobile data: lighter 3D. Remembered in this browser.
  const { t } = useUiLang()
  const [on, setOn] = useState(isLowData)
  return (
    <button className={`badge lowdata ${on ? 'badge-ok' : ''}`} aria-pressed={on}
      title="Data saver: lighter 3D lab"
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
        VIDYA uses no cookies or ad trackers. To show your teacher how the class is doing, we save which chapters you
        open and your quiz scores (plus your first name and class only if you add them). Questions and worksheet photos
        are sent to Google Gemini (NVIDIA Nemotron as backup) to answer them. <Link to="/privacy">Privacy policy</Link>
      </p>
      <button className="btn btn-primary" onClick={() => { giveConsent(); setShow(false) }}>
        OK, got it
      </button>
    </div>
  )
}

// Header chip: who is logged in, as what role + Logout ("Login" for people without an account).
const ROLE_LABEL = { admin: '🛡️ Admin', teacher: '👩‍🏫 Teacher', student: '🎒 Student', guest: '🚪 Bina account' }
function UserChip({ session }) {
  const label = session.name ? session.name.split(' ')[0] : session.email || ''
  return (
    <span className="user-chip">
      {session.photo && <img src={session.photo} alt="" referrerPolicy="no-referrer" />}
      <span className="user-name" title={session.saved === false ? 'Login hua, lekin server par save nahi hua' : undefined}>
        {label ? `${label} · ` : ''}{ROLE_LABEL[session.role] || ROLE_LABEL.guest}{session.saved === false ? ' ⚠' : ''}
      </span>
      <button className="link-btn small" onClick={logout}>{session.role === 'guest' ? 'Login' : 'Logout'}</button>
    </span>
  )
}

// RBAC in the UI: students do not see teacher pages (the SERVER also refuses their API calls).
// Teachers and "bina account" users see everything (guests need the Teacher PIN for class data).
function TeacherOnly({ session, children }) {
  if (session.role !== 'student') return children
  return (
    <div className="card center-card">
      <h2>👩‍🏫 Ye section teachers ke liye hai</h2>
      <p className="muted">Aap Student ke roop mein logged in ho. Teacher ho toh Logout karke "Teacher" chuno.</p>
      <Link className="btn btn-primary" to="/">Home par jao</Link>
    </div>
  )
}

// /admin for anyone else: a friendly note (the SERVER refuses non-admin tokens anyway).
function AdminOnly() {
  return (
    <div className="card center-card">
      <h2>🛡️ Ye section sirf VIDYA admins ke liye hai</h2>
      <p className="muted">Logout karke "Admin" chuno aur admin username se login karo.</p>
      <Link className="btn btn-primary" to="/">Home par jao</Link>
    </div>
  )
}

export default function App() {
  const { t } = useUiLang()
  const session = useSession()
  const { pathname } = useLocation()
  // FIRST SCREEN: no session yet → role + login (or "bina account"). Privacy/Terms stay readable.
  if (!session && !['/privacy', '/terms'].includes(pathname)) return <LoginGate />
  // Default admin password OR a temporary password from an admin (forgot password) →
  // ONLY the change-password screen until the person sets their own.
  if (session?.mustChange) {
    return <div className="login-wrap"><div className="login-card"><ChangePassword forced /></div></div>
  }
  const isStudent = session?.role === 'student'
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
          <NavLink to="/pyq">{t('nav.pyq')}</NavLink>
          <NavLink to="/lab">{t('nav.lab')}</NavLink>
          <NavLink to="/map">{t('nav.map')}</NavLink>
          {/* Teacher tab hidden for students (RBAC) */}
          {!isStudent && <NavLink to="/nidan">{t('nav.teacher')}</NavLink>}
          {session?.role === 'admin' && <NavLink to="/admin">🛡️ Admin</NavLink>}
        </nav>
        <LangToggle />
        <LowDataToggle />
        <StatusBadge />
        {session && <UserChip session={session} />}
      </header>

      <main className="main">
        <Suspense fallback={<div className="loading-page"><div className="spinner" /> Loading…</div>}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/lesson/:id" element={<LessonPage />} />
            <Route path="/lab" element={<LabPage />} />
            <Route path="/learn" element={<LearnPage />} />
            <Route path="/map" element={<MapPage />} />
            <Route path="/pyq" element={<PyqPage />} />
            <Route path="/nidan" element={session ? <TeacherOnly session={session}><NidanPage /></TeacherOnly> : <NidanPage />} />
            <Route path="/dashboard" element={session ? <TeacherOnly session={session}><Dashboard /></TeacherOnly> : <Dashboard />} />
            {/* Revise section removed (Dec 2026) — old links land on Home */}
            <Route path="/progress" element={<Navigate to="/" replace />} />
            <Route path="/admin" element={session?.role === 'admin' ? <AdminPage /> : <AdminOnly />} />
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
