// LoginGate.jsx — the first screen: "Aap kaun hain?" (Student / Teacher) → then sign in
// (Continue with Google / Continue with email / guest). Clean centred card, like modern app logins.
//
// WHY ROLE FIRST: the app shows different things to each: students get Study, 3D Lab, Map;
// teachers also get NIDAN + the class dashboard.
// RBAC: tapping "Teacher" is NOT enough. A teacher types the school's TEACHER CODE (given by the
// school admin); the SERVER checks it and only then saves role="teacher". A student who taps
// Teacher without the right code is refused — so students can never open the class dashboard.
// WHY A GUEST OPTION: on stage Wi-Fi can fail or a popup can be blocked — the demo must never be
// stuck behind a login. Guest progress stays on this phone only.
// FLOW: pick role → signInGoogle()/sendEmailLink()/continueAsGuest() (auth.js) → App re-renders.
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { authEnabled, completeEmailLinkIfAny, continueAsGuest, sendEmailLink, signInGoogle } from '../auth.js'

const ROLES = [
  { id: 'student', icon: '🎒', title: 'Student', hi: 'Main padhta / padhti hoon', note: 'Class 6–12: notes, quiz, doubts, 3D Lab, Map' },
  { id: 'teacher', icon: '👩‍🏫', title: 'Teacher', hi: 'Main padhata / padhati hoon', note: 'Sab kuch + NIDAN aur class dashboard (teacher code chahiye)' },
]

export default function LoginGate() {
  const [role, setRole] = useState('')
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')     // teacher code (only for role = teacher)
  const [busy, setBusy] = useState('')     // '', 'google', 'email', 'link'
  const [error, setError] = useState('')
  const [sent, setSent] = useState(false)  // email link sent → "check your inbox"

  // Opened from the emailed link? Finish the login automatically.
  useEffect(() => {
    setBusy('link')
    completeEmailLinkIfAny().catch((e) => setError(e.message)).finally(() => setBusy(''))
  }, [])

  const google = async () => {
    setError(''); setBusy('google')
    try { await signInGoogle(role, code.trim()) } catch (e) { setError(e.message) } finally { setBusy('') }
  }
  const mail = async (e) => {
    e.preventDefault()
    if (!/^\S+@\S+\.\S+$/.test(email)) { setError('Sahi email likho.'); return }
    setError(''); setBusy('email')
    try { await sendEmailLink(email.trim(), role, code.trim()); setSent(true) } catch (err) { setError(err.message) } finally { setBusy('') }
  }

  return (
    <div className="login-wrap">
      <div className="login-card" role="dialog" aria-labelledby="login-title">
        <div className="login-brand">
          <img src="/logo-mark.svg" alt="" className="brand-mark" onError={(e) => { e.currentTarget.style.display = 'none' }} />
          <span className="brand-name">VIDYA</span>
        </div>

        {!role ? (
          <>
            {/* STEP 1 — who are you? */}
            <h1 id="login-title" className="login-title">Aap kaun hain?</h1>
            <p className="muted login-sub">Aapke hisaab se app khulega.</p>
            <div className="role-grid">
              {ROLES.map((r) => (
                <button key={r.id} className="role-card" onClick={() => setRole(r.id)}>
                  <span className="role-icon" aria-hidden="true">{r.icon}</span>
                  <strong>{r.title}</strong>
                  <span className="small">{r.hi}</span>
                  <span className="muted small">{r.note}</span>
                </button>
              ))}
            </div>
          </>
        ) : sent ? (
          <>
            <h1 id="login-title" className="login-title">📩 Email check karo</h1>
            <p className="muted login-sub">
              <strong>{email}</strong> par login link bheja hai. Usi phone/laptop par link kholo — login apne aap ho jayega.
            </p>
            <button className="link-btn" onClick={() => setSent(false)}>← Doosra email</button>
          </>
        ) : (
          <>
            {/* STEP 2 — sign in */}
            <h1 id="login-title" className="login-title">{role === 'teacher' ? 'Teacher login' : 'Student login'}</h1>
            <p className="muted login-sub">
              <button className="link-btn" onClick={() => { setRole(''); setError('') }}>← Role badlo</button>
            </p>

            {/* Teacher code (RBAC). Teachers whose email the school added need not type it. */}
            {role === 'teacher' && (
              <div className="teacher-code">
                <label htmlFor="teacher-code" className="small">🔑 Teacher code <span className="muted">(school admin se milega)</span></label>
                <input id="teacher-code" type="password" autoComplete="off" value={code} maxLength={64}
                  onChange={(e) => setCode(e.target.value)} placeholder="Teacher code" />
              </div>
            )}

            {authEnabled ? (
              <>
                <button className="btn-google" onClick={google} disabled={!!busy}>
                  <GoogleG />
                  {busy === 'google' ? 'Login ho raha hai…' : 'Continue with Google'}
                </button>
                <div className="login-or"><span>OR</span></div>
                <form onSubmit={mail} className="login-email">
                  <label htmlFor="login-email" className="sr-only">Email</label>
                  <input id="login-email" type="email" autoComplete="email" placeholder="Enter your email"
                    value={email} onChange={(e) => setEmail(e.target.value)} maxLength={120} />
                  <button className="btn btn-primary btn-block" disabled={!!busy || !email}>
                    {busy === 'email' ? 'Bhej rahe hain…' : 'Continue with email'}
                  </button>
                </form>
              </>
            ) : (
              <p className="alert alert-warn small">Google login abhi set up nahi hai — neeche guest ki tarah aage badho.</p>
            )}

            {busy === 'link' && <p className="muted small">Login confirm ho raha hai…</p>}
            {error && <div className="alert alert-error small" role="alert">{error}</div>}

            <button className="link-btn login-guest" disabled={!!busy && busy !== 'link'}
              onClick={async () => {
                setError(''); setBusy('guest')
                try { await continueAsGuest(role, code.trim()) } catch (e) { setError(e.message) } finally { setBusy('') }
              }}>
              {role === 'teacher' ? 'Sirf teacher code se aage badho (guest)' : 'Bina login ke aage badho (guest)'}
            </button>
          </>
        )}

        <p className="muted small login-legal">
          Aage badhkar aap hamari <Link to="/terms">Terms</Link> aur <Link to="/privacy">Privacy policy</Link> maante hain.
          Login par sirf naam, email aur role save hota hai.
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
