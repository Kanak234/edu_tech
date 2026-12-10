// auth.js — login for VIDYA: Google account or email link (Firebase Authentication), or no login.
// No roles: login only tells the class WHO is studying. Class data is protected by the Teacher PIN.
//
// WHY FIREBASE AUTH: Google sign-in in one popup, passwordless email links, free on the Spark plan,
// and it gives a signed ID token that our server can VERIFY before saving anything (users.py).
// WHY LAZY IMPORT: the Firebase SDK is ~100 KB; it is only downloaded when the login screen needs it,
// so the home page stays fast on slow mobile internet.
//
// CONFIG: the 4 VITE_FIREBASE_* values come from Firebase console → Project settings → Your apps (web).
// They are PUBLIC identifiers (not secrets) and are set in Vercel → Environment Variables.
// If they are missing, `authEnabled` is false: the screen offers "continue without login" only.
//
// FLOW: LoginGate.jsx → signInGoogle()/sendEmailLink() → Firebase → finishLogin() → POST /api/login
//       (server verifies the token, saves users/{uid} in Firestore) → saveSession() → app opens.
import { useEffect, useState } from 'react'
import { apiUrl } from './api.js'
import { getStudent } from './student.js'

// VIDYA's own Firebase web config. These are PUBLIC identifiers (Firebase puts them in every web page),
// used as defaults so Google login also works on hosts where the VITE_FIREBASE_* variables were not set
// (that was the 10 Dec "Google login nahi ho raha" bug on Vercel). Env values still win when present.
const DEFAULT_CFG = {
  apiKey: 'AIzaSyB36aOrWMgmV3uMSzV2YYMmAlG0_x4HfNg',
  authDomain: 'vidya-nidan-40db4.firebaseapp.com',
  projectId: 'vidya-nidan-40db4',
  appId: '1:119191233220:web:53d6e9e3a787688a7c1f91',
}
const cfg = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || DEFAULT_CFG.apiKey,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || DEFAULT_CFG.authDomain,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || DEFAULT_CFG.projectId,
  appId: import.meta.env.VITE_FIREBASE_APP_ID || DEFAULT_CFG.appId,
}
export const authEnabled = Boolean(cfg.apiKey && cfg.authDomain && cfg.projectId)

const SESSION = 'vidya.session.v1' // { mode: 'google'|'email'|'guest', name, email, photo }
const EMAIL_KEY = 'vidya.loginEmail' // remembered between "send link" and "opened link"
const PIN_KEY = 'vidya.pin'          // Teacher dashboard PIN (guests only) — cleared on logout

// ---------- session in this browser (what the UI uses to decide access) ----------
export function getSession() {
  try { return JSON.parse(localStorage.getItem(SESSION) || 'null') } catch { return null }
}
function saveSession(s) {
  try { localStorage.setItem(SESSION, JSON.stringify(s)) } catch { /* private mode: lives for this visit */ }
  window.dispatchEvent(new Event('vidya:session'))
}
// No login: the app opens straight away; progress stays on this phone.
export function continueAsGuest() {
  saveSession({ mode: 'guest', name: '', email: '', photo: '' })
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
// the user to Firestore. Only then do we open the app.
async function finishLogin(user) {
  // Google already signed the user in. Now tell OUR server (it verifies the token and saves users/{uid}).
  // If the server cannot save (wrong setting, offline, cold start), the student is NOT stuck on the login
  // screen: the app opens anyway and the chip says the login was not saved. Login gives no special access.
  let body = {}
  let saved = false
  try {
    const idToken = await user.getIdToken()
    const res = await fetch(apiUrl('/api/login'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id_token: idToken, sid: getStudent().sid }),
    })
    body = await res.json().catch(() => ({}))
    saved = res.ok
    if (!res.ok) console.warn('VIDYA: login not saved on server:', res.status, body.detail)
  } catch (e) {
    console.warn('VIDYA: login not saved on server:', e)
  }
  saveSession({ mode: user.providerData?.[0]?.providerId === 'google.com' ? 'google' : 'email', saved,
    name: (saved && body.name) || user.displayName || '', email: (saved && body.email) || user.email || '',
    photo: (saved && body.photo) || user.photoURL || '' })
  return body
}

// Plain-language errors instead of Firebase codes.
function friendly(e) {
  const c = e?.code || ''
  const host = window.location.hostname
  if (c.includes('popup-closed') || c.includes('cancelled-popup')) return 'Login window band ho gaya. Dobara "Continue with Google" dabao.'
  if (c.includes('popup-blocked')) return 'Browser ne login popup rok diya. Address bar mein popup allow karo, phir dobara dabao.'
  if (c.includes('unauthorized-domain')) return `Firebase console → Authentication → Settings → Authorized domains mein "${host}" add karo.`
  if (c.includes('operation-not-allowed') || c.includes('configuration-not-found') || c.includes('admin-restricted'))
    return 'Firebase console → Authentication → Get started → Sign-in method → Google ON karo (aur Save).'
  if (c.includes('invalid-api-key') || c.includes('api-key-not-valid')) return 'Firebase web config galat hai (API key). Vercel ke VITE_FIREBASE_* values check karo.'
  if (c.includes('invalid-email')) return 'Email sahi nahi lag raha.'
  if (c.includes('network')) return 'Internet nahi mil raha. Dobara try karo.'
  if (c.includes('web-storage-unsupported')) return 'Browser mein cookies/storage band hai (incognito?). Normal window mein try karo, ya bina login ke shuru karo.'
  if (c.includes('internal-error')) return 'Google login service tak nahi pahunch pa rahe (internet, ad-blocker ya cookies band). Dobara try karo, ya bina login ke shuru karo.'
  return `${e?.message || 'Login nahi ho paya.'}${c ? ` (${c})` : ''}`
}

export async function signInGoogle() {
  try {
    const { auth, mod } = await getAuthMod()
    const provider = new mod.GoogleAuthProvider()
    provider.setCustomParameters({ prompt: 'select_account' }) // always show the account chooser
    const { user } = await mod.signInWithPopup(auth, provider)
    return await finishLogin(user)
  } catch (e) { throw new Error(friendly(e)) }
}

// Passwordless: we email a one-time sign-in link; opening it on this device finishes the login.
export async function sendEmailLink(email) {
  try {
    const { auth, mod } = await getAuthMod()
    await mod.sendSignInLinkToEmail(auth, email, { url: `${window.location.origin}/`, handleCodeInApp: true })
    localStorage.setItem(EMAIL_KEY, email)
  } catch (e) { throw new Error(friendly(e)) }
}

// Called once on app start: if this page was opened from the emailed link, complete the login.
export async function completeEmailLinkIfAny() {
  if (!authEnabled || !window.location.search.includes('oobCode')) return null
  try {
    const { auth, mod } = await getAuthMod()
    if (!mod.isSignInWithEmailLink(auth, window.location.href)) return null
    const email = localStorage.getItem(EMAIL_KEY) || window.prompt('Login confirm karne ke liye apna email dobara likho') || ''
    const { user } = await mod.signInWithEmailLink(auth, email, window.location.href)
    localStorage.removeItem(EMAIL_KEY)
    window.history.replaceState(null, '', '/') // remove the one-time code from the address bar
    return await finishLogin(user)
  } catch (e) { throw new Error(friendly(e)) }
}

export async function logout() {
  try { if (authEnabled && authPromise) { const { auth, mod } = await getAuthMod(); await mod.signOut(auth) } } catch { /* ignore */ }
  try { localStorage.removeItem(SESSION); sessionStorage.removeItem(PIN_KEY) } catch { /* ignore */ }
  window.dispatchEvent(new Event('vidya:session'))
}
