// auth.js — login for VIDYA, with ROLES (RBAC):
//   🛡️ Admin    — only 4 team admins (kanak, rahul, kaushal, ankit); control students + teachers + log file.
//   🎒 Student  — own account (username + password, class, roll); or Google.
//   👩‍🏫 Teacher — VIDYA's OWN teacher account (email + password, checked by our server, accounts.py);
//                or Google. The server gives a signed token; teacher pages + class data use it.
//   🚪 "Bina account ke shuru karo" (guest) — EVERY page works; class data asks the Teacher PIN.
// WHY OWN TEACHER ACCOUNTS: Firebase Google sign-in needs a one-time console switch (the API route needs
// billing — "BILLING_NOT_ENABLED"). Our own email + password login works without it, today.
// WHY LAZY FIREBASE IMPORT: the SDK is ~100 KB; only downloaded when someone taps "Continue with Google".
// FLOW: LoginGate.jsx → teacherLogin/teacherSignup/studentLogin/signInGoogle/continueAsGuest → saveSession()
//       → App shows pages by session.role; api.js sends session.token to teacher APIs (server checks it).
import { useEffect, useState } from 'react'
import { apiUrl } from './api.js'
import { getStudent, saveStudent } from './student.js'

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

// v2 (10 Dec): sessions saved before roles existed (v1, no role) are ignored → everybody sees the role screen.
const SESSION = 'vidya.session.v2' // { role: student|teacher|guest, mode, name, email, photo, token? }
try { localStorage.removeItem('vidya.session.v1') } catch { /* ignore */ }
const EMAIL_KEY = 'vidya.loginEmail' // remembered between "send link" and "opened link"
const PIN_KEY = 'vidya.pin'          // Teacher dashboard PIN (guests only) — cleared on logout

// ---------- session in this browser (what the UI uses to decide access) ----------
export function getSession() {
  try {
    const s = JSON.parse(localStorage.getItem(SESSION) || 'null')
    return s && ['student', 'teacher', 'admin', 'guest'].includes(s.role) ? s : null // no valid role → show login again
  } catch { return null }
}

// Is Google sign-in really switched ON in Firebase? (Authentication → Get started → Google)
// One tiny public call; until it is ON the Google button stays hidden instead of failing on stage.
let googleCheck = null
export function googleReady() {
  if (!authEnabled) return Promise.resolve(false)
  if (!googleCheck) {
    googleCheck = fetch(`https://identitytoolkit.googleapis.com/v1/projects?key=${cfg.apiKey}`)
      .then((r) => r.json())
      .then((j) => !j.error && (j.authorizedDomains || []).length > 0)
      .catch(() => false)
  }
  return googleCheck
}
function saveSession(s) {
  try { localStorage.setItem(SESSION, JSON.stringify(s)) } catch { /* private mode: lives for this visit */ }
  window.dispatchEvent(new Event('vidya:session'))
}
// No login: the app opens straight away; progress stays on this phone.
// 🚪 No account: every page opens (teacher pages too); the class dashboard asks the Teacher PIN.
export function continueAsGuest() {
  saveSession({ role: 'guest', mode: 'guest', name: '', email: '', photo: '' })
}

// Calls our own API and returns JSON, or throws an Error with the server's Hinglish message.
async function post(path, data) {
  let res
  try {
    res = await fetch(apiUrl(path), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) })
  } catch {
    throw new Error('Server se baat nahi ho pa rahi (internet?). Dobara try karo, ya bina account ke shuru karo.')
  }
  const body = await res.json().catch(() => ({}))
  if (!res.ok) {
    const d = body.detail
    // FastAPI form errors come as a list → show one plain line
    const msg = typeof d === 'string' ? d : Array.isArray(d) ? 'Form theek se bharo (email sahi ho, password kam se kam 6 akshar).' : `Error ${res.status}`
    throw new Error(msg)
  }
  return body
}

// 👩‍🏫 Teacher: own account in VIDYA's teacher database (no Firebase needed).
export async function teacherSignup({ name, email, password, school }) {
  const b = await post('/api/teacher/signup', { name, email, password, school })
  saveSession({ role: 'teacher', mode: 'password', name: b.name, email: b.email, photo: '', token: b.token })
}
export async function teacherLogin(email, password) {
  const b = await post('/api/teacher/login', { email, password })
  // mustChange: admin gave a temporary password (forgot password) → app asks for a new one first
  saveSession({ role: 'teacher', mode: 'password', name: b.name, email: b.email, photo: '', token: b.token, mustChange: !!b.must_change })
}

// 🎒 Student: own account (username + password) in VIDYA's student database. Also fills the local
// student record (name + class) so study activity reaches the teacher's class view.
function studentSession(b) {
  const label = b.roll ? `${b.name} (${b.roll})` : b.name
  saveStudent(label, b.cls)
  saveSession({ role: 'student', mode: 'password', name: label, email: '', photo: '', cls: b.cls, token: b.token, username: b.username, mustChange: !!b.must_change })
}
// ⚡ "Jaldi shuru": name + class only, no password — progress stays on this phone.
export function studentQuick({ name, cls, roll }) {
  const label = roll ? `${name.trim()} (${roll.trim()})` : name.trim()
  saveStudent(label, cls)
  saveSession({ role: 'student', mode: 'quick', name: label, email: '', photo: '', cls: Number(cls) })
}
export async function studentSignup({ name, username, password, cls, roll, school }) {
  studentSession(await post('/api/student/signup', { name, username, password, cls: Number(cls), roll, school }))
}
export async function studentLogin(username, password) {
  studentSession(await post('/api/student/login', { username, password }))
}

// 🛡️ Admin: only the 4 team admins (server list). First login with the default password →
// mustChange = true → the app shows ONLY the "change password" screen until it is changed.
export async function adminLogin(username, password) {
  const b = await post('/api/admin/login', { username, password })
  saveSession({ role: 'admin', mode: 'password', name: b.name, email: '', photo: '', token: b.token, username: b.username, mustChange: !!b.must_change })
}

// 🔑 Forgot password: no email server needed. The request shows up on the Admin page; an admin sets a
// temporary password and tells the person (call / in class); at the next login the app forces a new one.
export async function forgotPassword(role, ident, note = '') {
  const b = await post('/api/password/forgot', { role, ident, note })
  return b.message
}

// Change your OWN password (any account with a token). Clears the admin's mustChange flag.
export async function changePassword(oldPassword, newPassword) {
  const s = getSession()
  const res = await fetch(apiUrl('/api/account/password'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${s?.token || ''}` },
    body: JSON.stringify({ old_password: oldPassword, new_password: newPassword }),
  }).catch(() => null)
  if (!res) throw new Error('Server se baat nahi ho pa rahi.')
  const body = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(typeof body.detail === 'string' ? body.detail : 'Naya password kam se kam 8 akshar ka ho.')
  saveSession({ ...s, mustChange: false })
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
async function finishLogin(user, role = 'student') {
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
      body: JSON.stringify({ id_token: idToken, sid: getStudent().sid, role }),
    })
    body = await res.json().catch(() => ({}))
    saved = res.ok
    if (!res.ok) console.warn('VIDYA: login not saved on server:', res.status, body.detail)
  } catch (e) {
    console.warn('VIDYA: login not saved on server:', e)
  }
  saveSession({ role, token: body.token, mode: user.providerData?.[0]?.providerId === 'google.com' ? 'google' : 'email', saved,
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
    return 'Google login abhi ON nahi hai (Firebase console → Authentication → Get started → Google). Tab tak upar wala email + password login ya "Bina account ke shuru karo" use karo.'
  if (c.includes('invalid-api-key') || c.includes('api-key-not-valid')) return 'Firebase web config galat hai (API key). Vercel ke VITE_FIREBASE_* values check karo.'
  if (c.includes('invalid-email')) return 'Email sahi nahi lag raha.'
  if (c.includes('network')) return 'Internet nahi mil raha. Dobara try karo.'
  if (c.includes('web-storage-unsupported')) return 'Browser mein cookies/storage band hai (incognito?). Normal window mein try karo, ya bina login ke shuru karo.'
  if (c.includes('internal-error')) return 'Google login service tak nahi pahunch pa rahe (internet, ad-blocker ya cookies band). Dobara try karo, ya bina login ke shuru karo.'
  return `${e?.message || 'Login nahi ho paya.'}${c ? ` (${c})` : ''}`
}

export async function signInGoogle(role = 'student') {
  try {
    const { auth, mod } = await getAuthMod()
    const provider = new mod.GoogleAuthProvider()
    provider.setCustomParameters({ prompt: 'select_account' }) // always show the account chooser
    const { user } = await mod.signInWithPopup(auth, provider)
    return await finishLogin(user, role)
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

// Token for teacher APIs (api.js adds "Authorization: Bearer …"). null for students / guests.
export function teacherToken() {
  const s = getSession()
  return s?.role === 'teacher' || s?.role === 'admin' ? s.token || null : null
}
