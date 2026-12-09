// student.js — who is studying (for the teacher's "how many students used VIDYA" view).
// WHY: the teacher needs to see usage; but children's privacy comes first, so:
//   - no login, no phone, no email: just a RANDOM id made here in the browser
//   - first name + class only if the student types them in "Join your class" (optional)
//   - nothing is sent before the student taps "OK" on the notice (hasConsent)
// FLOW: LessonPage (open) / QuizView (quiz) / JoinCard (hello) -> track() -> POST /api/activity
//       -> backend students.py -> Firestore "students" -> Teacher dashboard (GET /api/students)
import { hasConsent } from './progress.js'
import { apiUrl } from './api.js'

const KEY = 'vidya.student.v1'

// Read the saved profile; make a random id the first time (never changes on this device).
export function getStudent() {
  let s = null
  try { s = JSON.parse(localStorage.getItem(KEY) || 'null') } catch { s = null }
  if (!s || !/^[a-z0-9]{8,40}$/.test(s.sid || '')) {
    const rnd = (crypto?.randomUUID?.() || `${Date.now()}${Math.random()}`).replace(/[^a-z0-9]/gi, '').toLowerCase()
    s = { sid: rnd.slice(0, 24).padEnd(8, '0'), name: '', cls: null }
    try { localStorage.setItem(KEY, JSON.stringify(s)) } catch { /* private mode — id lives for this visit */ }
  }
  return s
}

export function saveStudent(name, cls) {
  const s = { ...getStudent(), name: (name || '').trim().slice(0, 40), cls: cls ? Number(cls) : null }
  try { localStorage.setItem(KEY, JSON.stringify(s)) } catch { /* ignore */ }
  track({ event: 'hello' })
  return s
}

// Fire-and-forget: never blocks or breaks the page (keepalive = still sent if the page closes).
export function track(data) {
  if (!hasConsent()) return
  const s = getStudent()
  const body = { sid: s.sid, name: s.name || '', ...(s.cls ? { cls: s.cls } : {}), ...data }
  if (body.title) body.title = String(body.title).slice(0, 140)
  try {
    fetch(apiUrl('/api/activity'), {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), keepalive: true,
    }).catch(() => {})
  } catch { /* offline — skip */ }
}
