// progress.js — the student's quiz history, stored ONLY in this browser (localStorage).
// WHY local: no login is needed for a hackathon demo and no personal data leaves
// the device (privacy by design). Wrapped in try/catch because localStorage can be
// blocked (private mode) — then the app still works, it just doesn't remember.
// FLOW: Quiz.jsx -> saveAttempt() ; ProgressPage.jsx -> loadAttempts()/weakConcepts()

const KEY = 'vidya.progress.v1'
const CONSENT_KEY = 'vidya.consent.v1'

export function loadAttempts() {
  try {
    const data = JSON.parse(localStorage.getItem(KEY) || '[]')
    return Array.isArray(data) ? data : []
  } catch {
    return []
  }
}

export function saveAttempt(attempt) {
  try {
    const all = loadAttempts()
    all.unshift({ ...attempt, date: new Date().toISOString() })
    localStorage.setItem(KEY, JSON.stringify(all.slice(0, 200))) // keep the newest 200
  } catch {
    /* storage unavailable — ignore */
  }
}

export function clearAttempts() {
  try {
    localStorage.removeItem(KEY)
  } catch {
    /* ignore */
  }
}

// Concepts the student got wrong most often = what to revise next.
export function weakConcepts(attempts) {
  const wrong = {}
  const seen = {}
  for (const a of attempts) {
    for (const c of a.concepts || []) {
      seen[c.concept] = (seen[c.concept] || 0) + 1
      if (!c.correct) wrong[c.concept] = (wrong[c.concept] || 0) + 1
    }
  }
  return Object.keys(wrong)
    .map((concept) => ({ concept, wrong: wrong[concept], seen: seen[concept] }))
    .sort((a, b) => b.wrong - a.wrong)
}

export function hasConsent() {
  try {
    return localStorage.getItem(CONSENT_KEY) === 'yes'
  } catch {
    return true // nothing can be stored anyway, so don't nag
  }
}

export function giveConsent() {
  try {
    localStorage.setItem(CONSENT_KEY, 'yes')
  } catch {
    /* ignore */
  }
}
