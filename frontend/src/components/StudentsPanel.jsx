// StudentsPanel.jsx — Teacher dashboard: "How many students used VIDYA?" (data from Firestore).
// Shows totals + a table. "Sample students" toggle adds clearly marked sample rows for the demo
// (badge + "(sample)" in the name) — real numbers are always shown separately, never faked.
// FLOW: GET /api/students (X-Teacher-Pin) -> backend students.overview()
import { useEffect, useState } from 'react'
import { api } from '../api.js'

const ago = (t) => {
  const m = Math.round((Date.now() / 1000 - t) / 60)
  if (m < 60) return `${Math.max(1, m)} min ago`
  if (m < 1440) return `${Math.round(m / 60)} h ago`
  return `${Math.round(m / 1440)} d ago`
}

export default function StudentsPanel({ pin }) {
  const [sample, setSample] = useState(true) // demo-friendly default; rows are labelled
  const [data, setData] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    api.students(pin, sample).then((d) => { setData(d); setError('') }).catch((e) => setError(e.message))
  }, [pin, sample])

  if (error) return <div className="alert alert-warn">Students: {error}</div>
  if (!data) return <div className="card"><div className="spinner" /> Loading students…</div>
  const { summary: s, students } = data

  return (
    <section className="students-panel">
      <div className="row-between">
        <h2 className="section-title">🎒 Students using VIDYA</h2>
        <label className="small sample-toggle">
          <input type="checkbox" checked={sample} onChange={(e) => setSample(e.target.checked)} /> Show sample students
        </label>
      </div>
      <div className="stats">
        <div className="card stat"><strong>{s.students}</strong><span>students{s.includes_sample ? ` (${s.real_students} real)` : ''}</span></div>
        <div className="card stat"><strong>{s.active_today}</strong><span>active today</span></div>
        <div className="card stat"><strong>{s.chapters_opened}</strong><span>chapters opened</span></div>
        <div className="card stat"><strong>{s.quizzes}</strong><span>quizzes · avg {s.avg_score_pct ?? '—'}%</span></div>
      </div>
      {students.length === 0 ? (
        <p className="muted">No students yet. When a student opens a chapter or takes a quiz, they appear here.</p>
      ) : (
        <div className="card table-wrap">
          <table className="students-table">
            <thead>
              <tr><th>Student</th><th>Class</th><th>Chapters</th><th>Quizzes</th><th>Score</th><th>Last activity</th></tr>
            </thead>
            <tbody>
              {students.map((st) => {
                const last = st.recent?.[0]
                const pct = st.total ? Math.round((100 * st.score) / st.total) : null
                return (
                  <tr key={st.id}>
                    <th>
                      {(st.sample ? st.name.replace(' (sample)', '') : st.name) || <span className="muted">Anonymous</span>}{' '}
                      {st.sample && <span className="chip chip-warn">Sample</span>}
                    </th>
                    <td>{st.cls || '—'}</td>
                    <td>{st.opens}</td>
                    <td>{st.quizzes}</td>
                    <td className={pct === null ? '' : pct >= 60 ? 'ok' : 'bad'}>{pct === null ? '—' : `${pct}%`}</td>
                    <td className="small">{last ? `${last.event === 'quiz' ? '🎯' : '📘'} ${last.title} · ` : ''}{ago(st.last_seen)}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
      <p className="muted small">Saved in Google Firestore · deleted automatically after 90 days · first name/class only if the student added them.</p>
    </section>
  )
}
