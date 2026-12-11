// api.js — every call from the browser to our FastAPI backend lives here.
// WHY one file: pages never build URLs or parse errors themselves; if an endpoint
// changes, only this file changes. FLOW: pages -> api.js -> /api/... (main.py)

// Where the API lives. Empty = same site (Vercel, Cloud Run). The Firebase Hosting build sets
// VITE_API_BASE=https://vidya-nidan.vercel.app, because Firebase's free plan serves only the frontend.
export const API_BASE = (import.meta.env.VITE_API_BASE || '').replace(/\/$/, '')
export const apiUrl = (path) => API_BASE + path

// Error with the HTTP status attached (0 = no network, 504 = timed out) so pages can pick a fallback.
function fail(message, status) {
  const err = new Error(message)
  err.status = status
  return err
}

async function request(path, options = {}, timeoutMs = 0) {
  let res
  // Our own stopwatch: Vercel cuts at 60 s with an ugly 504 page; we stop a bit earlier and fall back.
  const ctrl = timeoutMs ? new AbortController() : null
  const timer = ctrl ? setTimeout(() => ctrl.abort(), timeoutMs) : null
  try {
    res = await fetch(apiUrl(path), ctrl ? { ...options, signal: ctrl.signal } : options)
  } catch (e) {
    if (e?.name === 'AbortError') throw fail('The AI took too long.', 504)
    // fetch only throws when the network itself fails (Wi-Fi down, server off).
    throw fail('Cannot reach the server. Check your internet connection and try again.', 0)
  } finally {
    if (timer) clearTimeout(timer)
  }
  let body = null
  try {
    body = await res.json()
  } catch {
    body = null
  }
  if (!res.ok) {
    // FastAPI puts the human-readable reason in `detail`.
    const detail = body && (typeof body.detail === 'string' ? body.detail : JSON.stringify(body.detail))
    throw fail(detail || `Request failed (${res.status})`, res.status)
  }
  return body
}

// Headers for teacher-only calls (RBAC): the signed-in TEACHER's token (server checks it), else the
// Teacher PIN (guests). Session is read straight from localStorage to avoid importing auth.js here.
async function teacherHeaders(pin) {
  if (pin) return { 'X-Teacher-Pin': pin }
  try {
    const s = JSON.parse(localStorage.getItem('vidya.session.v2') || 'null')
    if ((s?.role === 'teacher' || s?.role === 'admin') && s.token) return { Authorization: `Bearer ${s.token}` }
  } catch { /* no session */ }
  return {}
}

// Admin calls always use the admin's token (never a PIN).
function adminHeaders() {
  try { const s = JSON.parse(localStorage.getItem('vidya.session.v2') || 'null'); return s?.token ? { Authorization: `Bearer ${s.token}` } : {} } catch { return {} }
}

const json = (data) => ({
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(data),
})

export const api = {
  health: () => request('/api/health'),
  simulations: () => request('/api/simulations'),
  getLecture: (id) => request(`/api/lecture/${encodeURIComponent(id)}`),
  diagnose: ({ photo, student, grade, subject, demo = false }) => {
    // multipart/form-data because we upload a photo file.
    const form = new FormData()
    if (photo) form.append('photo', photo)
    form.append('student', student || '')
    form.append('grade', grade || '')
    form.append('subject', subject || 'auto')
    form.append('demo', demo ? 'true' : 'false')
    return request('/api/nidan', { method: 'POST', body: form })
  },
  curriculum: () => request('/api/curriculum'),
  // PYQ Pattern Predictor (pyq.py): boards/classes/subjects, then past papers -> likely questions
  pyqOptions: () => request('/api/pyq/options'),
  pyqPredict: (body) => request('/api/pyq/predict', json(body), 55000),
  // AI study pack; 55 s stopwatch (server budget is 50 s, Vercel hard cap 60 s).
  topicPack: (topicId, language, refresh = false) =>
    request('/api/topic', json({ topic_id: topicId, language, refresh }), 55000),
  // Instant pack from the syllabus key points + auto quiz (no AI) — used when the AI times out.
  offlinePack: (topicId, language) => request('/api/topic', json({ topic_id: topicId, language, offline: true }), 15000),
  // mode 'guided' = Seekho mode (first step + guiding question instead of the full answer)
  askDoubt: (lessonId, question, language, mode = 'answer') =>
    request('/api/doubt', json({ lesson_id: lessonId, question, language, mode })),
  // Teacher PIN (if the school set one) travels in a header, never in the URL.
  // Teacher-only live check of every AI model (uses a little quota, so it needs the PIN).
  aiCheck: async (pin) => request('/api/health?deep=1', { headers: await teacherHeaders(pin) }),
  // Teacher-only: student usage (sample=true adds clearly labelled sample students for the demo).
  students: async (pin, sample) => request(`/api/students${sample ? '?sample=1' : ''}`, { headers: await teacherHeaders(pin) }),
  // NIDAN Gap Fix: save the child's practice score (AFTER) next to the worksheet score (BEFORE).
  recheck: (id, { correct, total, first_try }) =>
    request(`/api/nidan/reports/${encodeURIComponent(id)}/recheck`, json({ correct, total, first_try })),
  // Teacher-only: who logged in (Google / email) — from Firestore "users".
  users: async (pin) => request('/api/users', { headers: await teacherHeaders(pin) }),
  // sample=true adds labelled SAMPLE worksheets (test data, never saved)
  // "Class manage karo" (Teacher PIN): class list with parent contacts.
  // Teacher database (own teacher accounts) — teacher-only list + remove.
  teacherAccounts: async (pin) => request('/api/teachers', { headers: await teacherHeaders(pin) }),
  removeTeacherAccount: async (pin, email) => request(`/api/teachers/${encodeURIComponent(email)}`, { method: 'DELETE', headers: await teacherHeaders(pin) }),
  // 🛡️ Admin (accounts.py + audit.py): overview, all accounts, control, the log file
  adminOverview: () => request('/api/admin/overview', { headers: adminHeaders() }),
  adminAccounts: (role) => request(`/api/admin/accounts/${role}`, { headers: adminHeaders() }),
  adminStatus: (role, id, status) => request(`/api/admin/accounts/${role}/${encodeURIComponent(id)}/status`, { ...json({ status }), headers: { 'Content-Type': 'application/json', ...adminHeaders() } }),
  adminReset: (role, id, newPassword) => request(`/api/admin/accounts/${role}/${encodeURIComponent(id)}/password`, { ...json({ new_password: newPassword }), headers: { 'Content-Type': 'application/json', ...adminHeaders() } }),
  adminDelete: (role, id) => request(`/api/admin/accounts/${role}/${encodeURIComponent(id)}`, { method: 'DELETE', headers: adminHeaders() }),
  adminResetRequests: () => request('/api/admin/reset-requests', { headers: adminHeaders() }),
  adminDismissRequest: (id) => request(`/api/admin/reset-requests/${encodeURIComponent(id)}`, { method: 'DELETE', headers: adminHeaders() }),
  adminLogs: (event = '') => request(`/api/admin/logs?limit=300${event ? `&event=${encodeURIComponent(event)}` : ''}`, { headers: adminHeaders() }),
  // download the log file (CSV) with the admin token, then save it in the browser
  adminLogFile: async () => {
    const res = await fetch(apiUrl('/api/admin/logs.csv'), { headers: adminHeaders() })
    if (!res.ok) throw new Error(`Log file download failed (${res.status})`)
    const url = URL.createObjectURL(await res.blob())
    const a = Object.assign(document.createElement('a'), { href: url, download: `vidya-log-${new Date().toISOString().slice(0, 10)}.csv` })
    document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url)
  },
  roster: async (pin) => request('/api/roster', { headers: await teacherHeaders(pin) }),
  addStudent: async (pin, data) => request('/api/roster', { ...json(data), headers: { 'Content-Type': 'application/json', ...(await teacherHeaders(pin)) } }),
  removeStudent: async (pin, id) => request(`/api/roster/${encodeURIComponent(id)}`, { method: 'DELETE', headers: await teacherHeaders(pin) }),
  nidanReports: async (pin, sample = false) =>
    request(`/api/nidan/reports${sample ? '?sample=1' : ''}`, { headers: await teacherHeaders(pin) }),
  deleteReport: (id, pin) =>
    teacherHeaders(pin).then((headers) => request(`/api/nidan/reports/${encodeURIComponent(id)}`, { method: 'DELETE', headers })),
}

// Simulation catalog rarely changes -> fetch once and share between components.
let catalogPromise = null
export function getCatalog() {
  if (!catalogPromise) catalogPromise = api.simulations().catch((e) => { catalogPromise = null; throw e })
  return catalogPromise
}
