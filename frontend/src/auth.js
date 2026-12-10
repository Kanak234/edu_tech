// auth.js — login for VIDYA: Google account or email link (Firebase Authentication) + the role
// the user picked on the login screen (student / teacher).
//
// WHY FIREBASE AUTH: Google sign-in in one popup, passwordless email links, free on the Spark plan,
// and it gives a signed ID token that our server can VERIFY before saving anything (users.py).
// WHY LAZY IMPORT: the Firebase SDK is ~100 KB; it is only downloaded when the login screen needs it,
// so the home page stays fast on slow mobile internet.
//
// CONFIG: the 4 VITE_FIREBASE_* values come from Firebase console → Project settings → Your apps (web).
// They are PUBLIC identifiers (not secrets) and are set in Vercel → Environment Variables.
// If they are missing, `authEnabled` is false: the screen still asks the role and offers Guest only.
//
// FLOW: LoginGate.jsx → signInGoogle()/sendEmailLink() → Firebase → finishLogin() → POST /api/login
//       (server verifies token, saves users/{uid} in Firestore) → saveSession() → App shows pages by role.
import { useEffect, useState } from 'react'
import { apiUrl } from './api.js'
import { getStudent } from './student.js'

const cfg = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
}
export const authEnabled = Boolean(cfg.apiKey && cfg.authDomain && cfg.projectId)

const SESSION = 'vidya.session.v1' // { role, mode: 'google'|'email'|'guest', name, email, photo }
const EMAIL_KEY = 'vidya.loginEmail' // remembered between "send link" and "opened link"
const ROLE_KEY = 'vidya.pendingRole' // role chosen before the email link was sent
const CODE_KEY = 'vidya.pendingCode' // teacher code typed before the email link was sent
const PIN_KEY = 'vidya.pin'          // same key the Teacher dashboard uses → opens without asking again

// ---------- session in this browser (what the UI uses to decide access) ----------
export function getSession() {
  try { return JSON.parse(localStorage.getItem(SESSION) || 'null') } catch { return null }
}
function saveSession(s) {
  try { localStorage.setItem(SESSION, JSON.stringify(s)) } catch { /* private mode: lives for this visit */ }
  window.dispatchEvent(new Event('vidya:session'))
}
// Remember the verified teacher code for this tab only, so the dashboard opens without a 2nd PIN prompt.
function rememberPin(code) { try { if (code) sessionStorage.setItem(PIN_KEY, code) } catch { /* ignore */ } }

// Guest: students go straight in. A guest TEACHER must prove the role with the school's teacher code
// (checked on the server, RBAC) — otherwise any student could tap "Teacher".
export async function continueAsGuest(role, code = '') {
  if (role === 'teacher') {
    const res = await fetch(apiUrl('/api/teacher/verify'), {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code }),
    }).catch(() => null)
    if (!res || !res.ok) throw new Error(res ? 'Teacher code galat hai.' : 'Server se baat nahi ho pa rahi.')
    rememberPin(code)
  }
  saveSession({ role, mode: 'guest', name: '', email: '', photo: '' })
}

// Fresh Firebase ID token of the signed-in user (null for guests). Teacher API calls send it as
// "Authorization: Bearer …"; the SERVER checks that this account is a verified teacher.
export async function currentIdToken() {
  if (!authEnabled || !authPromise) return null
  try { const { auth } = await getAuthMod(); return auth.currentUser ? await auth.currentUser.getIdToken() : null } catch { return null }
}

// React hook: re-renders when someone logs in / out (any component).
export function useSession() {
  const [s, setS] = useState(getSession)
  useEffect(() => {
    const on = () => setS(getSession())
    window.addEventListener('vidya:session', on)
    window.addEventListener('storage', on)
    return () => { window.removeEventListener('vidya:session', on); window.removeEventListener('storage', on) }
  }, [])
  return s
}

// ---------- Firebase (loaded only when needed) ----------
let authPromise = null
async function getAuthMod() {
  if (!authEnabled) throw new Error('Login is not set up yet — continue as guest.')
  if (!authPromise) {
    authPromise = (async () => {
      const { initializeApp } = await import('firebase/app')
      const mod = await import('firebase/auth')
      const auth = mod.getAuth(initializeApp(cfg))
      return { auth, mod }
    })()
  }
  return authPromise
}

// After Firebase says "signed in": send the ID token to OUR server, which verifies it and writes
// the user (with role) to Firestore. Only then do we open the app.
async function finishLogin(user, role, code = '') {
  const idToken = await user.getIdToken()
  const res = await fetch(apiUrl('/api/login'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id_token: idToken, role, sid: getStudent().sid, teacher_code: code }),
  })
  const body = await res.json().catch(() => ({}))
  if (!res.ok) {
    // Server refused (e.g. wrong teacher code): sign out of Firebase so no half-login stays behind.
    try { const { auth, mod } = await getAuthMod(); await mod.signOut(auth) } catch { /* ignore */ }
    throw new Error(body.detail || `Login failed (${res.status})`)
  }
  if (body.role === 'teacher') rememberPin(code)
  // The ROLE comes from the server's answer (RBAC), not from the button the user tapped.
  saveSession({ role: body.role || 'student', mode: user.providerData?.[0]?.providerId === 'google.com' ? 'google' : 'email',
    name: body.name || user.displayName || '', email: body.email || user.email || '', photo: body.photo || '' })
  return body
}

// Plain-language errors instead of Firebase codes.
function friendly(e) {
  const c = e?.code || ''
  if (c.includes('popup-closed') || c.includes('cancelled-popup')) return 'Login window band ho gaya. Dobara try karo.'
  if (c.includes('popup-blocked')) return 'Browser ne popup rok diya. Popup allow karke dobara try karo.'
  if (c.includes('unauthorized-domain')) return 'Is website ko Firebase mein allow nahi kiya gaya (Authorized domains).'
  if (c.includes('invalid-email')) return 'Email sahi nahi lag raha.'
  if (c.includes('network')) return 'Internet nahi mil raha. Dobara try karo.'
  if (c.includes('operation-not-allowed')) return 'Ye login method Firebase mein ON nahi hai.'
  return e?.message || 'Login nahi ho paya.'
}

export async function signInGoogle(role, code = '') {
  try {
    const { auth, mod } = await getAuthMod()
    const provider = new mod.GoogleAuthProvider()
    provider.setCustomParameters({ prompt: 'select_account' }) // always show the account chooser
    const { user } = await mod.signInWithPopup(auth, provider)
    return await finishLogin(user, role, code)
  } catch (e) { throw new Error(friendly(e)) }
}

// Passwordless: we email a one-time sign-in link; opening it on this device finishes the login.
export async function sendEmailLink(email, role, code = '') {
  try {
    const { auth, mod } = await getAuthMod()
    await mod.sendSignInLinkToEmail(auth, email, { url: `${window.location.origin}/`, handleCodeInApp: true })
    localStorage.setItem(EMAIL_KEY, email)
    localStorage.setItem(ROLE_KEY, role)
    sessionStorage.setItem(CODE_KEY, code)
  } catch (e) { throw new Error(friendly(e)) }
}

// Called once on app start: if this page was opened from the emailed link, complete the login.
export async function completeEmailLinkIfAny() {
  if (!authEnabled || !window.location.search.includes('oobCode')) return null
  try {
    const { auth, mod } = await getAuthMod()
    if (!mod.isSignInWithEmailLink(auth, window.location.href)) return null
    const email = localStorage.getItem(EMAIL_KEY) || window.prompt('Login confirm karne ke liye apna email dobara likho') || ''
    const role = localStorage.getItem(ROLE_KEY) || 'student'
    const code = sessionStorage.getItem(CODE_KEY) || ''
    const { user } = await mod.signInWithEmailLink(auth, email, window.location.href)
    localStorage.removeItem(EMAIL_KEY)
    localStorage.removeItem(ROLE_KEY)
    sessionStorage.removeItem(CODE_KEY)
    window.history.replaceState(null, '', '/') // remove the one-time code from the address bar
    return await finishLogin(user, role, code)
  } catch (e) { throw new Error(friendly(e)) }
}

export async function logout() {
  try { if (authEnabled && authPromise) { const { auth, mod } = await getAuthMod(); await mod.signOut(auth) } } catch { /* ignore */ }
  try { localStorage.removeItem(SESSION); sessionStorage.removeItem(PIN_KEY) } catch { /* ignore */ }
  window.dispatchEvent(new Event('vidya:session'))
}
