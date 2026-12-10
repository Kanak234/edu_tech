// ChangePassword.jsx — change your OWN password (admins, teachers, students with an account).
// forced=true → shown INSTEAD of the app when an admin logs in with the default password the first time
//   (the default is public on GitHub, so it must stop working before the admin sees any data).
// FLOW: auth.js changePassword → POST /api/account/password → accounts.change_password → audit log.
import { useState } from 'react'
import { changePassword, logout } from '../auth.js'

export function ChangePassword({ forced = false }) {
  const [f, setF] = useState({ old: '', a: '', b: '' })
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [ok, setOk] = useState('')
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const submit = async (e) => {
    e.preventDefault(); setErr(''); setOk('')
    if (f.a.length < 8) { setErr('Naya password kam se kam 8 akshar ka ho.'); return }
    if (f.a !== f.b) { setErr('Dono naye password same nahi hain.'); return }
    setBusy(true)
    try { await changePassword(f.old, f.a); setOk('Password badal gaya ✅'); setF({ old: '', a: '', b: '' }) } catch (x) { setErr(x.message) } finally { setBusy(false) }
  }
  return (
    <form className="login-email" onSubmit={submit} style={{ maxWidth: 380 }}>
      <h2>🔑 {forced ? 'Pehle naya password banao' : 'Password badlo'}</h2>
      {forced && <p className="muted small">Abhi wala password (default ya admin ka diya temporary) sirf ek baar ke liye hai. Apna naya password banao, phir app khulega.</p>}
      <label htmlFor="cp-old" className="sr-only">Purana password</label>
      <input id="cp-old" type="password" value={f.old} onChange={set('old')} placeholder={forced ? "Abhi wala password" : "Purana password"} autoComplete="current-password" maxLength={100} />
      <label htmlFor="cp-a" className="sr-only">Naya password</label>
      <input id="cp-a" type="password" value={f.a} onChange={set('a')} placeholder="Naya password (kam se kam 8)" autoComplete="new-password" maxLength={100} />
      <label htmlFor="cp-b" className="sr-only">Naya password dobara</label>
      <input id="cp-b" type="password" value={f.b} onChange={set('b')} placeholder="Naya password dobara" autoComplete="new-password" maxLength={100} />
      <button className="btn btn-primary btn-block" disabled={busy}>{busy ? 'Ruko…' : 'Password badlo'}</button>
      {err && <div className="alert alert-error small" role="alert">{err}</div>}
      {ok && <div className="alert alert-ok small" role="status">{ok}</div>}
      {forced && <button type="button" className="link-btn small" onClick={logout}>Logout</button>}
    </form>
  )
}
