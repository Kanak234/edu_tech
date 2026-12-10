// Dashboard.jsx — Teacher view of the whole class: a heatmap (rows = students,
// columns = mistake types, darker = more mistakes) + every saved NIDAN report.
// WHY: a teacher with 40 children needs to see at a glance which gap is common
// (teach it to everyone) and which is individual (small-group help).
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api.js'
import StudentsPanel from '../components/StudentsPanel.jsx'
import ClassManager from '../components/ClassManager.jsx'
import NidanReport, { prettyError } from '../components/NidanReport.jsx'

export default function Dashboard() {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [open, setOpen] = useState(null)
  // Teacher PIN (only if the server sets TEACHER_PIN). Kept for this browser tab only.
  const [pin, setPin] = useState(() => { try { return sessionStorage.getItem('vidya.pin') || '' } catch { return '' } })
  const [needPin, setNeedPin] = useState(false)
  const [pinInput, setPinInput] = useState('')
  // TEST DATA switch: adds clearly labelled SAMPLE students + worksheets (never saved, never mixed
  // silently with real ones) so the dashboard can be shown before real students use the app.
  const [sample, setSample] = useState(true)

  const load = (p = pin, smp = sample) =>
    api.nidanReports(p, smp).then((d) => { setData(d); setNeedPin(false); setError('') }).catch((e) => {
      if (/locked/i.test(e.message)) setError('🔒 Teacher dashboard is locked. The school admin must set a TEACHER_PIN (at least 6 characters) on the server — children\'s reports are never open without it.')
      else if (/PIN/i.test(e.message)) setNeedPin(true)
      else setError(e.message)
    })
  useEffect(() => { load(pin, sample) }, [sample]) // eslint-disable-line react-hooks/exhaustive-deps

  const unlock = (e) => {
    e.preventDefault()
    try { sessionStorage.setItem('vidya.pin', pinInput) } catch { /* ignore */ }
    setPin(pinInput)
    load(pinInput)
  }

  const remove = async (id) => {
    if (!window.confirm('Delete this report?')) return
    try {
      await api.deleteReport(id, pin)
      setOpen(null)
      load()
    } catch (e) {
      setError(e.message)
    }
  }

  if (needPin) {
    return (
      <form className="card center-card" onSubmit={unlock}>
        <h2>🔒 Teacher PIN</h2>
        <p className="muted">Class reports contain children's results, so they are protected.</p>
        <label htmlFor="pin" className="sr-only">Teacher PIN</label>
        <input id="pin" type="password" inputMode="numeric" autoComplete="off" value={pinInput}
          onChange={(e) => setPinInput(e.target.value)} placeholder="Enter PIN" />
        {pin && <p className="small" style={{ color: 'var(--bad)' }}>Wrong PIN, try again.</p>}
        <button className="btn btn-primary" disabled={!pinInput}>Open dashboard</button>
      </form>
    )
  }
  if (error) return <div className="alert alert-error">{error}</div>
  if (!data) return <div className="loading-page"><div className="spinner" /> Loading class data…</div>

  const { summary, reports } = data
  const max = Math.max(1, ...summary.rows.flatMap((r) => Object.values(r.counts)))

  return (
    <div className="page">
      <p className="eyebrow">Teacher dashboard</p>
      <div className="row-between">
        <h1>Class learning gaps</h1>
        <label className="small sample-toggle">
          <input type="checkbox" checked={sample} onChange={(e) => setSample(e.target.checked)} /> 🧪 Sample (test) data dikhao
        </label>
      </div>
      <AiCheck pin={pin} />
      <ClassManager pin={pin} />
      <TeachersPanel pin={pin} />
      <LoginsPanel pin={pin} />
      <StudentsPanel pin={pin} sample={sample} />
      <h2 className="section-title">🩺 NIDAN worksheet diagnoses</h2>
      {reports.length === 0 ? (
        <div className="card center-card">
          <p>No diagnoses yet. Diagnose a few worksheets and the class heatmap appears here.</p>
          <Link className="btn btn-primary" to="/nidan">Diagnose a worksheet</Link>
        </div>
      ) : (
        <>
          <div className="stats">
            <div className="card stat"><strong>{summary.reports}</strong><span>worksheets</span></div>
            <div className="card stat"><strong>{summary.rows.length}</strong><span>students</span></div>
            <div className="card stat">
              <strong>{summary.columns[0] ? prettyError(summary.columns[0]) : '—'}</strong>
              <span>most common gap</span>
            </div>
            {/* GAP FIX: how many children practised after NIDAN and how many improved. */}
            <div className="card stat">
              <strong>{summary.improved || 0}/{summary.rechecked || 0}</strong>
              <span>improved after gap-fix practice</span>
            </div>
          </div>

          {summary.columns.length > 0 && (
            <div className="card">
              <h3>Heatmap</h3>
              <div className="table-wrap">
                <table className="heatmap">
                  <thead>
                    <tr><th>Student</th>{summary.columns.map((c) => <th key={c}>{prettyError(c)}</th>)}</tr>
                  </thead>
                  <tbody>
                    {summary.rows.map((r) => (
                      <tr key={r.student}>
                        <th>{r.student}</th>
                        {summary.columns.map((c) => {
                          const v = r.counts[c] || 0
                          return (
                            <td key={c} style={{ background: v ? `rgba(244,63,94,${0.15 + 0.75 * (v / max)})` : 'transparent' }}>
                              {v || ''}
                            </td>
                          )
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <h2 className="section-title">Reports</h2>
          <div className="report-list">
            {reports.map((r) => (
              <div key={r.id} className="card report-row">
                <div className="row-between">
                  <button className="link-btn" onClick={() => setOpen(open === r.id ? null : r.id)}>
                    {r.sample && <span className="chip chip-warn">Sample</span>} <strong>{r.student}</strong> · Class {r.grade} · {prettyError(r.detected_subject)} · {r.score.correct}/{r.score.total}
                    {r.recheck ? ` → ${r.recheck.correct}/${r.recheck.total} after practice` : ''} ·{' '}
                    {new Date(r.created_at * 1000).toLocaleString()}
                  </button>
                  {!r.sample && <button className="btn btn-ghost btn-small" onClick={() => remove(r.id)} aria-label={`Delete report of ${r.student}`}>Delete</button>}
                </div>
                {open === r.id && <NidanReport report={r} />}
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  )
}

// Teacher-only: one tiny live call to every AI model — shows "ok" or the exact problem
// (quota used up, key rejected, model retired). Kept behind the PIN because it uses quota.
function AiCheck({ pin }) {
  const [res, setRes] = useState(null)
  const [busy, setBusy] = useState(false)
  const run = () => {
    setBusy(true)
    api.aiCheck(pin).then(setRes).catch((e) => setRes({ error: e.message })).finally(() => setBusy(false))
  }
  return (
    <details className="card ai-check">
      <summary>🩺 AI status check (admin)</summary>
      <button className="btn btn-ghost btn-small" onClick={run} disabled={busy}>{busy ? 'Checking…' : 'Check Gemini + Nemotron now'}</button>
      {res?.error && <p className="small" style={{ color: 'var(--bad)' }}>{res.error}</p>}
      {res?.live && (
        <ul className="small">
          {Object.entries(res.live.gemini || {}).map(([m, v]) => <li key={m}><b>{m}</b>: {v}</li>)}
          {Object.entries(res.live.gemma || {}).map(([m, v]) => <li key={m}><b>{m}</b>: {v}</li>)}
          {typeof res.live.nemotron === 'string'
            ? <li><b>Nemotron</b>: {res.live.nemotron}</li>
            : Object.entries(res.live.nemotron || {}).map(([m, v]) => <li key={m}><b>{m.split('/').pop()}</b>: {v}</li>)}
          {/* Firebase status in plain words: green = reports are saved for good in Firestore */}
          <li className={res.storage === 'firestore' ? 'ok' : 'bad'}>
            {res.storage === 'firestore' ? '🔥 Firebase (Firestore): connected — reports are saved' : `⚠️ Storage: ${res.storage}`}
          </li>
          {res.storage_error && <li className="muted small">Firebase error: {res.storage_error}</li>}
        </ul>
      )}
    </details>
  )
}

// Teacher-only: everyone who signed in with Google / email (Firestore "users").
// WHY: shows the class (and the jury) that every login really lands in the Firebase database.
function LoginsPanel({ pin }) {
  const [d, setD] = useState(null)
  useEffect(() => { api.users(pin).then(setD).catch(() => setD(null)) }, [pin])
  if (!d) return null
  return (
    <details className="card" open={d.total > 0}>
      <summary>🔐 Logins (Firebase) — {d.total} log</summary>
      {d.total === 0 ? <p className="muted small">Abhi tak koi Google / email login nahi hua.</p> : (
        <div className="table-wrap">
          <table className="items">
            <thead><tr><th>Name</th><th>Email</th><th>Method</th><th>Last login</th></tr></thead>
            <tbody>
              {d.users.slice(0, 50).map((u, i) => (
                <tr key={i}>
                  <td>{u.name || '—'}</td><td>{u.email || '—'}</td>
                  <td>{u.provider === 'google.com' ? 'Google' : 'Email link'}</td>
                  <td>{u.last_login ? new Date(u.last_login * 1000).toLocaleString() : ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </details>
  )
}

// Teacher database (own teacher accounts, accounts.py): who can open this dashboard. Teacher-only.
// Password hashes never leave the server — only name, email, school, last login.
function TeachersPanel({ pin }) {
  const [d, setD] = useState(null)
  const [error, setError] = useState('')
  const load = () => api.teacherAccounts(pin).then(setD).catch((e) => setError(e.message))
  useEffect(() => { load() }, [pin]) // eslint-disable-line react-hooks/exhaustive-deps
  const remove = async (email) => {
    if (!window.confirm(`${email} ka teacher account hatana hai? Unka login turant band ho jayega.`)) return
    try { await api.removeTeacherAccount(pin, email); load() } catch (e) { setError(e.message) }
  }
  if (error) return <div className="alert alert-warn small">Teachers: {error}</div>
  if (!d) return null
  return (
    <details className="card" open={d.teachers.length > 0}>
      <summary>👩‍🏫 Teacher database — {d.teachers.length} teacher account</summary>
      {d.teachers.length === 0 ? <p className="muted small">Abhi koi teacher account nahi. Login screen → Teacher → "Naya account".</p> : (
        <div className="table-wrap">
          <table className="items">
            <thead><tr><th>Naam</th><th>Email</th><th>School</th><th>Login</th><th>Last login</th><th /></tr></thead>
            <tbody>
              {d.teachers.map((t) => (
                <tr key={t.email}>
                  <td>{t.name || '—'}</td><td>{t.email}</td><td>{t.school || '—'}</td>
                  <td>{t.provider === 'google' ? 'Google' : 'Email + password'}</td>
                  <td>{t.last_login ? new Date(t.last_login * 1000).toLocaleString() : ''}</td>
                  <td><button className="link-btn small" onClick={() => remove(t.email)}>Hatao</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </details>
  )
}
