// LoginGate.jsx — first screen with ROLES (RBAC):
//   1. "Aap kaun hain?" → 🎒 Student · 👩‍🏫 Teacher · 🛡️ Admin  (+ a big "Bina account ke shuru karo" button)
//   2. Student → Login | Register (username + password, class, roll) → VIDYA's student database (server).
//                "Jaldi shuru" = only name + class on this phone (no password) for a quick start.
//      Admin   → only the 4 team admins; first login with the default password forces a new password.
//      Teacher → Login | Naya account with email + password → VIDYA's own teacher database (server).
//                (Google optional — works once Google sign-in is switched ON in the Firebase console)
// WHY OWN TEACHER LOGIN: it needs no Firebase setting, so it works today on every deploy.
// WHY "BINA ACCOUNT": on stage Wi-Fi or Google can fail — the demo must never be stuck behind a login.
// FLOW: auth.js (teacherLogin / teacherSignup / studentLogin / signInGoogle / continueAsGuest) → App re-renders.
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  completeEmailLinkIfAny, adminLogin, continueAsGuest, googleReady, forgotPassword, signInGoogle, studentLogin, studentQuick, studentSignup, teacherLogin, teacherSignup,
} from '../auth.js'

const ROLES = [
  { id: 'student', icon: '🎒', title: 'Student', hi: 'Main padhta / padhti hoon', note: 'Chapters, visual memory, 3D lab, quiz' },
  { id: 'teacher', icon: '👩‍🏫', title: 'Teacher', hi: 'Main padhata / padhati hoon', note: 'Sab kuch + NIDAN, class dashboard, parents' },
  { id: 'admin', icon: '🛡️', title: 'Admin', hi: 'Sirf VIDYA team', note: 'Students + teachers control, log file' },
]

export default function LoginGate() {
  const [role, setRole] = useState('')
  const [tab, setTab] = useState('login')        // teacher: 'login' | 'signup'
  const [stab, setStab] = useState('login')      // student: 'login' | 'signup' | 'quick'
  const [f, setF] = useState({ name: '', cls: '', roll: '', email: '', password: '', school: '', username: '' })
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })

  // Google button only when Google sign-in is really ON in Firebase (else it would just show an error).
  const [google0, setGoogle0] = useState(false)
  useEffect(() => { googleReady().then(setGoogle0) }, [])
  // Opened from an emailed sign-in link (Firebase)? finish it.
  useEffect(() => { completeEmailLinkIfAny().catch((e) => setError(e.message)) }, [])

  const run = async (what, fn) => {
    setError(''); setBusy(what)
    try { await fn() } catch (e) { setError(e.message) } finally { setBusy('') }
  }
  const student = (e) => {
    e.preventDefault()
    if (stab === 'quick') {                              // name + class only, kept on this phone
      if (!f.name.trim() || !f.cls) { setError('Apna naam aur class chuno.'); return }
      studentQuick({ name: f.name, cls: f.cls, roll: f.roll })
      return
    }
    if (!/^[a-z0-9._@-]{3,40}$/i.test(f.username.trim())) { setError('Username 3–40 akshar: a-z, 0-9, . _ - (space nahi).'); return }
    if (f.password.length < 6) { setError('Password kam se kam 6 akshar ka ho.'); return }
    if (stab === 'signup' && (!f.name.trim() || !f.cls)) { setError('Naam aur class bharo.'); return }
    run('student', () => (stab === 'signup'
      ? studentSignup({ name: f.name, username: f.username.trim(), password: f.password, cls: f.cls, roll: f.roll, school: f.school })
      : studentLogin(f.username.trim(), f.password)))
  }
  const admin = (e) => {
    e.preventDefault()
    if (!f.username.trim() || !f.password) { setError('Username aur password bharo.'); return }
    run('admin', () => adminLogin(f.username.trim(), f.password))
  }
  const teacher = (e) => {
    e.preventDefault()
    if (!/^\S+@\S+\.\S+$/.test(f.email)) { setError('Sahi email likho.'); return }
    if (f.password.length < 6) { setError('Password kam se kam 6 akshar ka ho.'); return }
    if (tab === 'signup' && !f.name.trim()) { setError('Apna naam likho.'); return }
    run('teacher', () => (tab === 'signup'
      ? teacherSignup({ name: f.name, email: f.email, password: f.password, school: f.school })
      : teacherLogin(f.email, f.password)))
  }
  const google = () => run('google', () => signInGoogle(role))
  // 🔑 Password bhool gaye → request goes to the Admin page (same reply for every username)
  const [forgot, setForgot] = useState(false)
  const [forgotMsg, setForgotMsg] = useState('')
  const sendForgot = (e) => {
    e.preventDefault()
    const ident = (role === 'teacher' ? f.email : f.username).trim()
    if (!ident) { setError(role === 'teacher' ? 'Apna email likho.' : 'Apna username likho.'); return }
    run('forgot', async () => setForgotMsg(await forgotPassword(role, ident, f.note || '')))
  }
  const forgotBox = forgot ? (
    <form className="login-email forgot-box" onSubmit={sendForgot}>
      <strong>🔑 Password bhool gaye?</strong>
      <span className="muted small">Request admin ke paas jayegi. Admin aapko ek temporary password batayega.</span>
      {role === 'teacher'
        ? <input type="email" value={f.email} onChange={set('email')} placeholder="Aapka email *" maxLength={120} aria-label="Email" />
        : <input value={f.username} onChange={set('username')} placeholder="Aapka username *" maxLength={40} aria-label="Username" autoCapitalize="none" />}
      <input value={f.note || ''} onChange={set('note')} placeholder="Pehchan ke liye (jaise Class 8 B, roll 12 / phone)" maxLength={120} aria-label="Note" />
      <button className="btn btn-block" disabled={!!busy}>{busy === 'forgot' ? 'Ruko…' : 'Admin ko request bhejo'}</button>
      {forgotMsg && <div className="alert alert-ok small" role="status">{forgotMsg}</div>}
      <button type="button" className="link-btn small" onClick={() => { setForgot(false); setForgotMsg('') }}>← Login par wapas</button>
    </form>
  ) : (
    <button type="button" className="link-btn small forgot-link" onClick={() => { setForgot(true); setError('') }}>Password bhool gaye?</button>
  )

  return (
    <div className="login-wrap">
      <div className="login-card" role="dialog" aria-labelledby="login-title">
        <div className="login-brand">
          <img src="/logo-mark.svg" alt="" className="brand-mark" onError={(e) => { e.currentTarget.style.display = 'none' }} />
          <span className="brand-name">VIDYA</span>
        </div>

        {!role && (
          <>
            <h1 id="login-title" className="login-title">Dekho. Samjho. Yaad rakho.</h1>
            <p className="muted login-sub">Aap kaun hain?</p>
            <div className="role-grid">
              {ROLES.map((r) => (
                <button key={r.id} className="role-card" onClick={() => { setRole(r.id); setError(''); setForgot(false); setForgotMsg('') }}>
                  <span className="role-icon" aria-hidden="true">{r.icon}</span>
                  <strong>{r.title}</strong>
                  <span className="small">{r.hi}</span>
                  <span className="muted small">{r.note}</span>
                </button>
              ))}
            </div>
            <div className="login-or"><span>OR</span></div>
            <button className="btn btn-primary btn-block" onClick={continueAsGuest}>🚪 Bina account ke shuru karo</button>
            <p className="muted small" style={{ marginTop: '0.5rem' }}>Saare features chalenge. Teacher dashboard ke liye school ka Teacher PIN lagega.</p>
          </>
        )}

        {role === 'student' && (
          <>
            <h1 id="login-title" className="login-title">🎒 Student</h1>
            <p className="muted login-sub"><button className="link-btn" onClick={() => setRole('')}>← Wapas</button></p>
            <div className="seg" role="tablist" style={{ marginBottom: '0.8rem' }}>
              {[['login', 'Login'], ['signup', 'Register'], ['quick', 'Jaldi shuru']].map(([k, l]) => (
                <button key={k} role="tab" aria-selected={stab === k} className={stab === k ? 'on' : ''} onClick={() => { setStab(k); setError('') }}>{l}</button>
              ))}
            </div>
            <form className="login-email" onSubmit={student}>
              {stab !== 'login' && (
                <>
                  <label htmlFor="s-name" className="sr-only">Naam</label>
                  <input id="s-name" value={f.name} onChange={set('name')} placeholder="Apna naam *" maxLength={40} autoComplete="given-name" />
                  <div className="row" style={{ flexWrap: 'nowrap' }}>
                    <label htmlFor="s-cls" className="sr-only">Class</label>
                    <select id="s-cls" value={f.cls} onChange={set('cls')}>
                      <option value="">Class *</option>
                      {[6, 7, 8, 9, 10, 11, 12].map((c) => <option key={c} value={c}>Class {c}</option>)}
                    </select>
                    <label htmlFor="s-roll" className="sr-only">Roll no</label>
                    <input id="s-roll" value={f.roll} onChange={set('roll')} placeholder="Roll no" maxLength={10} />
                  </div>
                </>
              )}
              {stab !== 'quick' && (
                <>
                  <label htmlFor="s-user" className="sr-only">Username</label>
                  <input id="s-user" value={f.username} onChange={set('username')} placeholder="Username * (jaise ravi8a)" maxLength={40} autoComplete="username" autoCapitalize="none" />
                  <label htmlFor="s-pass" className="sr-only">Password</label>
                  <input id="s-pass" type="password" value={f.password} onChange={set('password')} placeholder="Password * (kam se kam 6)" maxLength={100}
                    autoComplete={stab === 'signup' ? 'new-password' : 'current-password'} />
                </>
              )}
              <button className="btn btn-primary btn-block" disabled={!!busy}>
                {busy === 'student' ? 'Ruko…' : stab === 'signup' ? 'Account banao' : stab === 'quick' ? 'Padhai shuru karo →' : 'Login'}
              </button>
            </form>
            {stab === 'login' && forgotBox}
            {stab === 'quick' && <p className="muted small">Jaldi shuru: koi password nahi, progress sirf is phone par.</p>}
            {google0 && (
              <>
                <div className="login-or"><span>OR</span></div>
                <button className="btn-google" onClick={google} disabled={!!busy}><GoogleG />{busy === 'google' ? 'Login ho raha hai…' : 'Continue with Google'}</button>
              </>
            )}
          </>
        )}

        {role === 'admin' && (
          <>
            <h1 id="login-title" className="login-title">🛡️ Admin login</h1>
            <p className="muted login-sub"><button className="link-btn" onClick={() => setRole('')}>← Wapas</button></p>
            <form className="login-email" onSubmit={admin}>
              <label htmlFor="a-user" className="sr-only">Admin username</label>
              <input id="a-user" value={f.username} onChange={set('username')} placeholder="Admin username" maxLength={40} autoComplete="username" autoCapitalize="none" />
              <label htmlFor="a-pass" className="sr-only">Password</label>
              <input id="a-pass" type="password" value={f.password} onChange={set('password')} placeholder="Password" maxLength={100} autoComplete="current-password" />
              <button className="btn btn-primary btn-block" disabled={!!busy}>{busy === 'admin' ? 'Ruko…' : 'Admin login'}</button>
            </form>
            {forgotBox}
            <p className="muted small">Sirf VIDYA team ke 4 admin. Naya admin app se nahi ban sakta.</p>
          </>
        )}

        {role === 'teacher' && (
          <>
            <h1 id="login-title" className="login-title">👩‍🏫 Teacher</h1>
            <p className="muted login-sub"><button className="link-btn" onClick={() => setRole('')}>← Wapas</button></p>
            <div className="seg" role="tablist" style={{ marginBottom: '0.8rem' }}>
              <button role="tab" aria-selected={tab === 'login'} className={tab === 'login' ? 'on' : ''} onClick={() => { setTab('login'); setError('') }}>Login</button>
              <button role="tab" aria-selected={tab === 'signup'} className={tab === 'signup' ? 'on' : ''} onClick={() => { setTab('signup'); setError('') }}>Naya account</button>
            </div>
            <form className="login-email" onSubmit={teacher}>
              {tab === 'signup' && (
                <>
                  <label htmlFor="t-name" className="sr-only">Naam</label>
                  <input id="t-name" value={f.name} onChange={set('name')} placeholder="Aapka naam *" maxLength={60} autoComplete="name" />
                  <label htmlFor="t-school" className="sr-only">School</label>
                  <input id="t-school" value={f.school} onChange={set('school')} placeholder="School ka naam" maxLength={80} />
                </>
              )}
              <label htmlFor="t-email" className="sr-only">Email</label>
              <input id="t-email" type="email" value={f.email} onChange={set('email')} placeholder="Email *" maxLength={120} autoComplete="email" />
              <label htmlFor="t-pass" className="sr-only">Password</label>
              <input id="t-pass" type="password" value={f.password} onChange={set('password')} placeholder="Password * (kam se kam 6)" maxLength={100}
                autoComplete={tab === 'signup' ? 'new-password' : 'current-password'} />
              <button className="btn btn-primary btn-block" disabled={!!busy}>
                {busy === 'teacher' ? 'Ruko…' : tab === 'signup' ? 'Account banao' : 'Login'}
              </button>
            </form>
            {tab === 'login' && forgotBox}
            {google0 && (
              <>
                <div className="login-or"><span>OR</span></div>
                <button className="btn-google" onClick={google} disabled={!!busy}><GoogleG />{busy === 'google' ? 'Login ho raha hai…' : 'Continue with Google'}</button>
              </>
            )}
          </>
        )}

        {error && <div className="alert alert-error small" role="alert">{error}</div>}
        {role && (
          <button className="link-btn login-guest" onClick={continueAsGuest} disabled={!!busy}>Bina account ke shuru karo</button>
        )}

        <p className="muted small login-legal">
          Aage badhkar aap hamari <Link to="/terms">Terms</Link> aur <Link to="/privacy">Privacy policy</Link> maante hain.
          Password kabhi save nahi hota — sirf uska surakshit hash.
        </p>
      </div>
    </div>
  )
}

// Google "G" mark drawn inline (Google's sign-in branding guideline: the G logo on a white button).
function GoogleG() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.2-.1-2.3-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.2-.1-2.3-.4-3.5z" />
    </svg>
  )
}
