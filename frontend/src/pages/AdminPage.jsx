// AdminPage.jsx — 🛡️ the ADMIN control room (only the 4 VIDYA team admins: kanak, rahul, kaushal, ankit).
// WHAT IT SHOWS: how much data has come in (students, teachers, admins, study activity, NIDAN reports,
//   class list, logins in the last 24 h) → all teacher + student accounts with Band karo / Chalu karo /
//   Password reset / Delete → the LOG FILE (every sign-up, login, failed login, admin action) with filter + CSV download.
// SECURITY: every call carries the admin token; the SERVER re-checks it (main.py _check_admin), so hiding
//   this page is not the protection — the API is. Admins themselves can't be deleted or disabled.
// FLOW: api.js admin* → /api/admin/* → accounts.py + audit.py → Firestore (audit_log, *_accounts).
import { useCallback, useEffect, useState } from 'react'
import { api } from '../api.js'
import { ChangePassword } from '../components/ChangePassword.jsx'

const fmt = (t) => (t ? new Date(t * 1000).toLocaleString('en-IN', { dateStyle: 'short', timeStyle: 'short' }) : '—')
const EVENT_LABEL = {
  signup: '🆕 Registration', login: '✅ Login', login_failed: '❌ Galat password', login_blocked: '⛔ Band account',
  password_changed: '🔑 Password badla', password_change_failed: '🔑 Galat purana password', password_reset: '🔁 Admin reset',
  disable: '⛔ Band kiya', enable: '▶️ Chalu kiya', delete: '🗑️ Delete', roster_add: '👪 Class list +', roster_delete: '👪 Class list −',
  nidan_delete: '📝 NIDAN delete', log_download: '⬇️ Log download',
  password_forgot: '🆘 Password bhoola', reset_request_dismissed: '✖️ Request hatayi',
}

export default function AdminPage() {
  const [ov, setOv] = useState(null)
  const [tab, setTab] = useState('student')       // 'student' | 'teacher' | 'admin' | 'logs' | 'me'
  const [rows, setRows] = useState([])
  const [logs, setLogs] = useState([])
  const [event, setEvent] = useState('')
  const [q, setQ] = useState('')
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')

  const [reqs, setReqs] = useState([])           // 🆘 forgot-password requests waiting for an admin
  const me = (() => { try { return JSON.parse(localStorage.getItem('vidya.session.v2') || '{}').username } catch { return '' } })()
  const loadOverview = useCallback(() => {
    api.adminResetRequests().then((r) => setReqs(r.requests)).catch(() => {})
    return api.adminOverview().then(setOv).catch((e) => setErr(e.message))
  }, [])
  const loadTab = useCallback(() => {
    setErr('')
    if (tab === 'logs') return api.adminLogs(event).then((r) => setLogs(r.logs)).catch((e) => setErr(e.message))
    if (tab === 'me') return null
    return api.adminAccounts(tab).then((r) => setRows(r.accounts)).catch((e) => setErr(e.message))
  }, [tab, event])
  useEffect(() => { loadOverview() }, [loadOverview])
  useEffect(() => { loadTab() }, [loadTab])

  // one helper for every control button: run → message → refresh numbers + list
  const act = async (fn, done) => {
    setErr(''); setMsg('')
    try { await fn(); setMsg(done); loadOverview(); loadTab() } catch (e) { setErr(e.message) }
  }
  const toggle = (r) => act(() => api.adminStatus(tab, r.id, r.status === 'disabled' ? 'active' : 'disabled'),
    `${r.name || r.id}: ${r.status === 'disabled' ? 'chalu' : 'band'} kar diya.`)
  // Forgot password help: admin types a TEMPORARY password, tells the person; they must change it at login.
  const resetFor = (role, id, name) => {
    const p = window.prompt(`${name || id} ka TEMPORARY password (kam se kam 6 akshar). Login par unhe naya banana padega:`)
    if (p && p.length >= 6) act(() => api.adminReset(role, id, p), `${name || id} ko temporary password "${p}" bata do — login karte hi woh apna naya password banayenge.`)
    else if (p) setErr('Kam se kam 6 akshar.')
  }
  const reset = (r) => resetFor(tab, r.id, r.name)
  const remove = (r) => {
    if (window.confirm(`${r.name || r.id} ka account hamesha ke liye delete karein?`)) act(() => api.adminDelete(tab, r.id), `${r.name || r.id} delete ho gaya.`)
  }

  const shown = rows.filter((r) => !q || JSON.stringify([r.name, r.id, r.school, r.cls]).toLowerCase().includes(q.toLowerCase()))
  const a = ov?.accounts

  return (
    <div className="page admin-page">
      <h1>🛡️ Admin</h1>
      <p className="muted">Poora VIDYA ek jagah: kitna data aaya, kaun aaya, kisne kya kiya.</p>

      {/* ---- the numbers: "kitna student ka data aaya" ---- */}
      {ov && (
        <div className="admin-stats">
          <Stat n={a.student.total} l="Students (account)" s={`${a.student.active} active`} />
          <Stat n={a.teacher.total} l="Teachers" s={`${a.teacher.active} active`} />
          <Stat n={ov.activity?.students ?? 0} l="Padhai karne wale" s={`${ov.activity?.quizzes ?? 0} quiz · ${ov.activity?.chapters_opened ?? 0} chapters`} />
          <Stat n={ov.nidan.reports} l="NIDAN reports" s={`${ov.nidan.rechecked} recheck`} />
          <Stat n={ov.roster} l="Class list (parents)" />
          <Stat n={ov.last_24h.login} l="Login (24 ghante)" s={`${ov.last_24h.signup} naye · ${ov.last_24h.login_failed} galat`} />
          <Stat n={ov.log_entries} l="Log entries" />
          <Stat n={a.admin.total} l="Admins" s="max 4" />
          <Stat n={ov.reset_requests ?? 0} l="Password requests" s="bhoola hua password" />
        </div>
      )}
      {ov && (
        <div className="admin-classes small muted">
          Class-wise students: {Object.entries(ov.students_by_class).map(([c, n]) => `${c}: ${n}`).join(' · ')}
        </div>
      )}

      <div className="seg" role="tablist" style={{ margin: '1rem 0' }}>
        {[['student', '🎒 Students'], ['teacher', '👩‍🏫 Teachers'], ['admin', '🛡️ Admins'], ['logs', '📜 Log file'], ['me', '🔑 Mera password']].map(([k, l]) => (
          <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => { setTab(k); setMsg('') }}>{l}</button>
        ))}
      </div>

      {msg && <div className="alert alert-ok small" role="status">{msg}</div>}

      {/* 🆘 password bhool gaye — requests from the login screen */}
      {reqs.length > 0 && (
        <div className="card reset-reqs">
          <h2>🆘 Password reset requests ({reqs.length})</h2>
          {reqs.map((r) => (
            <div key={r.id} className="reset-req">
              <span><strong>{r.name || r.account}</strong> · {r.role} · <code>{r.account}</code>{r.note ? ` · “${r.note}”` : ''} <span className="muted small">{fmt(r.at)}</span></span>
              <span className="admin-actions">
                <button className="btn btn-small" onClick={() => resetFor(r.role, r.account, r.name)}>Temporary password do</button>
                <button className="btn btn-small" onClick={() => act(() => api.adminDismissRequest(r.id), 'Request hata di.')}>Hatao</button>
              </span>
            </div>
          ))}
          <p className="muted small">Pehle pehchan pakki karo (class / roll / phone), phir hi password do.</p>
        </div>
      )}
      {err && <div className="alert alert-error small" role="alert">{err}</div>}

      {['student', 'teacher', 'admin'].includes(tab) && (
        <div className="card">
          <input className="admin-search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Naam / username / school se dhundho" aria-label="Search" />
          {shown.length === 0 && <p className="muted">Abhi koi account nahi.</p>}
          <div className="table-wrap">
            <table className="admin-table">
              <thead><tr><th>Naam</th><th>{tab === 'teacher' ? 'Email' : 'Username'}</th>{tab === 'student' && <th>Class</th>}{tab !== 'admin' && <th>School</th>}<th>Status</th><th>Last login</th><th>Logins</th><th>Control</th></tr></thead>
              <tbody>
                {shown.map((r) => (
                  <tr key={r.id} className={r.status === 'disabled' ? 'is-off' : ''}>
                    <td>{r.name || '—'}</td>
                    <td>{r.id}</td>
                    {tab === 'student' && <td>{r.cls}{r.roll ? ` · #${r.roll}` : ''}</td>}
                    {tab !== 'admin' && <td>{r.school || '—'}</td>}
                    <td>{r.status === 'disabled' ? '⛔ Band' : r.must_change ? '🔑 Password badalna baaki' : '✅ Active'}</td>
                    <td>{fmt(r.last_login)}</td>
                    <td>{r.logins ?? 0}</td>
                    {tab === 'admin' && (
                      <td className="admin-actions">
                        {r.id !== me && <button className="btn btn-small" onClick={() => reset(r)}>Password bhoole? Reset</button>}
                      </td>
                    )}
                    {tab !== 'admin' && (
                      <td className="admin-actions">
                        <button className="btn btn-small" onClick={() => toggle(r)}>{r.status === 'disabled' ? 'Chalu karo' : 'Band karo'}</button>
                        {r.provider !== 'google' && <button className="btn btn-small" onClick={() => reset(r)}>Password reset</button>}
                        <button className="btn btn-small btn-danger" onClick={() => remove(r)}>Delete</button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {tab === 'admin' && <p className="muted small">Admins sirf 4 hain (kanak, rahul, kaushal, ankit). Inhe na delete kar sakte, na naya bana sakte — ye code mein fixed hai. Koi admin apna password bhool jaye toh doosra admin use temporary password de sakta hai.</p>}
        </div>
      )}

      {tab === 'logs' && (
        <div className="card">
          <div className="row">
            <select value={event} onChange={(e) => setEvent(e.target.value)} aria-label="Event filter">
              <option value="">Sab events</option>
              {Object.entries(EVENT_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
            <button className="btn" onClick={() => act(() => api.adminLogFile(), 'Log file download ho gayi (CSV — Excel / Sheets mein khulegi).')}>⬇️ Log file (CSV)</button>
            <button className="btn" onClick={loadTab}>↻ Refresh</button>
          </div>
          <p className="muted small">Password, token aur phone number kabhi log nahi hote. IP sirf ek chhota hash.</p>
          <div className="table-wrap">
            <table className="admin-table">
              <thead><tr><th>Samay</th><th>Event</th><th>Kisne</th><th>Role</th><th>Kis par</th><th>Detail</th></tr></thead>
              <tbody>
                {logs.map((l) => (
                  <tr key={l.id}>
                    <td>{fmt(l.at)}</td><td>{EVENT_LABEL[l.event] || l.event}</td><td>{l.actor || '—'}</td>
                    <td>{l.role || '—'}</td><td>{l.target || '—'}</td><td className="small">{l.detail || ''}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {logs.length === 0 && <p className="muted">Abhi koi log nahi.</p>}
        </div>
      )}

      {tab === 'me' && <div className="card"><ChangePassword /></div>}
    </div>
  )
}

function Stat({ n, l, s }) {
  return (
    <div className="admin-stat">
      <strong>{n}</strong>
      <span>{l}</span>
      {s && <span className="muted small">{s}</span>}
    </div>
  )
}
