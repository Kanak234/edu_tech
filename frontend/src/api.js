// api.js — every call from the browser to our FastAPI backend lives here.
// WHY one file: pages never build URLs or parse errors themselves; if an endpoint
// changes, only this file changes. FLOW: pages -> api.js -> /api/... (main.py)

async function request(path, options = {}) {
  let res
  try {
    res = await fetch(path, options)
  } catch {
    // fetch only throws when the network itself fails (Wi-Fi down, server off).
    throw new Error('Cannot reach the server. Check your internet connection and try again.')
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
    throw new Error(detail || `Request failed (${res.status})`)
  }
  return body
}

const json = (data) => ({
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(data),
})

export const api = {
  health: () => request('/api/health'),
  simulations: () => request('/api/simulations'),
  analyzeLecture: (url, language, { refresh = false, demo = false } = {}) =>
    request('/api/lecture', json({ url, language, refresh, demo })),
  getLecture: (id) => request(`/api/lecture/${encodeURIComponent(id)}`),
  recentLectures: () => request('/api/lectures/recent'),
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
  topicPack: (topicId, language) => request('/api/topic', json({ topic_id: topicId, language })),
  askDoubt: (lessonId, question, language) =>
    request('/api/doubt', json({ lesson_id: lessonId, question, language })),
  // Teacher PIN (if the school set one) travels in a header, never in the URL.
  nidanReports: (pin) => request('/api/nidan/reports', { headers: pin ? { 'X-Teacher-Pin': pin } : {} }),
  deleteReport: (id, pin) =>
    request(`/api/nidan/reports/${encodeURIComponent(id)}`, { method: 'DELETE', headers: pin ? { 'X-Teacher-Pin': pin } : {} }),
}

// Simulation catalog rarely changes -> fetch once and share between components.
let catalogPromise = null
export function getCatalog() {
  if (!catalogPromise) catalogPromise = api.simulations().catch((e) => { catalogPromise = null; throw e })
  return catalogPromise
}
