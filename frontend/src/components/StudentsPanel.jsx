// StudentsPanel.jsx — Teacher dashboard: EVERY student's performance in one table.
// For each student: class, chapters opened, quizzes, ACCURACY bar, STATUS (Needs help / On track /
// Excellent / Not started), WEAK chapters (quizzes under 60%), the login account (name + email, if
// the student signed in with Google/email), and last activity. Click a row → recent activity.
// Filters: class, status, name search. Sorted weakest first, so the teacher sees who needs help.
// Sample (test) students come from the dashboard switch and always carry a "Sample" badge.
// FLOW: GET /api/students (teacher PIN or verified teacher token — RBAC) → backend students.overview()
import { useEffect, useMemo, useState } from 'react'
import { api } from '../api.js'

const ago = (t) => {
  const m = Math.round((Date.now() / 1000 - t) / 60)
  if (m < 60) return `${Math.max(1, m)} min ago`
  if (m < 1440) return `${Math.round(m / 60)} h ago`
  return `${Math.round(m / 1440)} d ago`
}

// Status words the teacher reads (Hinglish) + colour class.
const STATUS = {
  needs_help: { label: '🔴 Madad chahiye', cls: 'chip-bad' },
  on_track: { label: '🟡 Theek chal raha', cls: 'chip-warn' },
  excellent: { label: '🟢 Bahut accha', cls: 'chip-ok' },
  not_started: { label: '⚪ Quiz nahi diya', cls: '' },
}

export default function StudentsPanel({ pin, sample = true }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [cls, setCls] = useState('')       // class filter ('' = all)
  const [status, setStatus] = useState('') // status filter ('' = all)
  const [q, setQ] = useState('')           // name / email search
  const [open, setOpen] = useState(null)   // student id whose recent activity is expanded

  useEffect(() => {
    api.students(pin, sample).then((d) => { setData(d); setError('') }).catch((e) => setError(e.message))
  }, [pin, sample])

  // Filtering happens in the browser (a class is at most a few hundred rows).
  const rows = useMemo(() => {
    if (!data) return []
    const needle = q.trim().toLowerCase()
    return data.students.filter((st) =>
      (!cls || String(st.cls) === cls) && (!status || st.status === status) &&
      (!needle || `${st.name} ${st.account_name || ''} ${st.email || ''}`.toLowerCase().includes(needle)))
  }, [data, cls, status, q])

  if (error) return <div className="alert alert-warn">Students: {error}</div>
  if (!data) return <div className="card"><div className="spinner" /> Loading students…</div>
  const s = data.summary

  return (
    <section className="students-panel">
      <h2 className="section-title">🎒 Students ka performance</h2>
      <div className="stats">
        <div className="card stat"><strong>{s.students}</strong><span>students{s.includes_sample ? ` (${s.real_students} real)` : ''}</span></div>
        <div className="card stat stat-bad"><strong>{s.needs_help}</strong><span>madad chahiye (&lt; 60%)</span></div>
        <div className="card stat stat-ok"><strong>{s.excellent}</strong><span>bahut accha (≥ 85%)</span></div>
        <div className="card stat"><strong>{s.avg_score_pct ?? '—'}%</strong><span>class average · {s.quizzes} quizzes</span></div>
        <div className="card stat"><strong>{s.active_today}</strong><span>aaj active</span></div>
      </div>

      <div className="card filters">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="🔍 Naam ya email" aria-label="Search student" />
        <select value={cls} onChange={(e) => setCls(e.target.value)} aria-label="Class filter">
          <option value="">Sab classes</option>
          {(s.classes || []).map((c) => <option key={c} value={String(c)}>Class {c}</option>)}
        </select>
        <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status filter">
          <option value="">Sab status</option>
          {Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
        </select>
        <span className="muted small">{rows.length} dikh rahe</span>
      </div>

      {rows.length === 0 ? (
        <p className="muted">Koi student nahi mila. Jab student chapter khole ya quiz de, woh yahan dikhega.</p>
      ) : (
        <div className="card table-wrap">
          <table className="students-table">
            <thead>
              <tr><th>Student</th><th>Class</th><th>Chapters</th><th>Quizzes</th><th>Accuracy</th><th>Status</th><th>Kamzor chapters</th><th>Last activity</th></tr>
            </thead>
            <tbody>
              {rows.map((st) => {
                const last = st.recent?.[0]
                const name = (st.sample ? st.name.replace(' (sample)', '') : st.name) || st.account_name
                const stt = STATUS[st.status] || STATUS.not_started
                return [
                  <tr key={st.id} className="clickable" onClick={() => setOpen(open === st.id ? null : st.id)}
                      tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && setOpen(open === st.id ? null : st.id)}
                      aria-expanded={open === st.id}>
                    <th>
                      {name || <span className="muted">Anonymous</span>}{' '}
                      {st.sample && <span className="chip chip-warn">Sample</span>}
                      {st.email && <div className="muted small">✉️ {st.email}</div>}
                    </th>
                    <td>{st.cls || '—'}</td>
                    <td>{st.opens}</td>
                    <td>{st.quizzes}</td>
                    <td>
                      {st.pct === null ? '—' : (
                        <div className="acc">
                          <div className="acc-track"><div className={`acc-fill ${st.pct >= 60 ? 'ok' : 'bad'}`} style={{ width: `${st.pct}%` }} /></div>
                          <span>{st.pct}%</span>
                        </div>
                      )}
                    </td>
                    <td><span className={`chip ${stt.cls}`}>{stt.label}</span></td>
                    <td className="small">{st.weak?.length ? st.weak.join(', ') : <span className="muted">—</span>}</td>
                    <td className="small">{last ? `${last.event === 'quiz' ? '🎯' : '📘'} ${last.title} · ` : ''}{ago(st.last_seen)}</td>
                  </tr>,
                  open === st.id && (
                    <tr key={`${st.id}-d`} className="detail-row">
                      <td colSpan={8}>
                        <strong className="small">Haal ki activity:</strong>
                        <ul className="recent-list">
                          {(st.recent || []).map((it, i) => (
                            <li key={i} className="small">
                              {it.event === 'quiz' ? '🎯 Quiz' : '📘 Padha'}: {it.title}
                              {it.event === 'quiz' && it.total ? ` — ${it.score}/${it.total}` : ''} · {ago(it.at)}
                            </li>
                          ))}
                        </ul>
                      </td>
                    </tr>
                  ),
                ]
              })}
            </tbody>
          </table>
        </div>
      )}
      <p className="muted small">Google Firestore mein save · 90 din baad apne aap delete · email sirf login wale students ka · Sample = test data, save nahi hota.</p>
    </section>
  )
}
