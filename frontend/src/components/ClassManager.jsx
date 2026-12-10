// ClassManager.jsx — Teacher dashboard → "🏫 Class manage karo".
//   Tab 1 "Students jodo": add a student (name, class, roll, village) + parent details (name, mobile,
//          how they like to be reached). Each row shows the student's performance (if they used VIDYA)
//          and buttons to reach the parent: 📩 SMS · 📞 Call · WhatsApp · 🔊 Suno (read the message aloud).
//   Tab 2 "Teachers jodo": add / remove teachers by Google email (used by the STRICT_TEACHERS add-on).
//
// WHY SMS + CALL FIRST: in villages many parents have a basic phone and no WhatsApp. sms: and tel:
// links open the teacher's OWN phone apps — free, work on any phone, no message gateway or cost.
// WhatsApp is shown only as an extra. "Suno" reads the message in Hindi so the teacher can say it on a call.
// FLOW: this component → api.roster/addStudent/... (teacher-only, RBAC) → backend roster.py → Firestore.
import { useEffect, useState } from 'react'
import { api } from '../api.js'

const EMPTY = { name: '', cls: '', roll: '', village: '', parent_name: '', parent_phone: '', contact: 'sms' }
const CONTACT = { sms: '📩 SMS', call: '📞 Call', whatsapp: 'WhatsApp' }

// Short Hinglish message for the parent, built from the student's performance (no AI, no data leaves
// the teacher's phone until the teacher presses Send in their own SMS / WhatsApp app).
export function parentMessage(st) {
  const p = st.performance
  const hi = st.parent_name ? `Namaste ${st.parent_name} ji` : 'Namaste'
  let body
  if (!p || p.pct === null || p.pct === undefined) body = `${st.name} ne abhi VIDYA app par quiz nahi diya hai. Ghar par roz 15 minute padhne mein madad karein.`
  else if (p.pct < 60) body = `${st.name} ka quiz score ${p.pct}% hai, thodi madad chahiye${p.weak?.length ? ` (${p.weak.join(', ')})` : ''}. Ghar par roz 15 minute saath baithkar padhayein.`
  else body = `${st.name} accha kar raha/rahi hai — quiz score ${p.pct}%. Shabashi dijiye!`
  return `${hi}, ${body} - Class teacher, VIDYA`
}

export default function ClassManager({ pin }) {
  const [tab, setTab] = useState('students')
  return (
    <section className="card class-manager">
      <div className="row-between">
        <h2 className="section-title" style={{ margin: 0 }}>🏫 Class manage karo</h2>
        <div className="seg" role="tablist">
          <button role="tab" aria-selected={tab === 'students'} className={tab === 'students' ? 'on' : ''} onClick={() => setTab('students')}>🎒 Students jodo</button>
          <button role="tab" aria-selected={tab === 'teachers'} className={tab === 'teachers' ? 'on' : ''} onClick={() => setTab('teachers')}>👩‍🏫 Teachers jodo</button>
        </div>
      </div>
      {tab === 'students' ? <Students pin={pin} /> : <Teachers pin={pin} />}
    </section>
  )
}

function Students({ pin }) {
  const [list, setList] = useState(null)
  const [form, setForm] = useState(EMPTY)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [msgFor, setMsgFor] = useState(null) // student id whose message box is open

  const load = () => api.roster(pin).then((d) => setList(d.students)).catch((e) => setError(e.message))
  useEffect(() => { load() }, [pin]) // eslint-disable-line react-hooks/exhaustive-deps

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })
  const add = async (e) => {
    e.preventDefault()
    setError('')
    // Same checks as the server (form validation): name + class needed, phone = Indian mobile.
    if (!form.name.trim() || !form.cls) { setError('Naam aur class zaroori hai.'); return }
    if (form.parent_phone && !/^(\+?91|0)?[6-9]\d{9}$/.test(form.parent_phone.replace(/\s/g, ''))) {
      setError('Mobile number 10 digit ka hona chahiye (6, 7, 8 ya 9 se shuru).'); return
    }
    setBusy(true)
    try {
      await api.addStudent(pin, { ...form, cls: Number(form.cls), parent_phone: form.parent_phone.replace(/\s/g, '') })
      setForm({ ...EMPTY, cls: form.cls, contact: form.contact }) // keep class for adding the next child fast
      load()
    } catch (err) { setError(err.message) } finally { setBusy(false) }
  }
  const remove = async (st) => {
    if (!window.confirm(`${st.name} ko list se hatana hai?`)) return
    try { await api.removeStudent(pin, st.id); load() } catch (e) { setError(e.message) }
  }

  return (
    <>
      <form className="roster-form" onSubmit={add}>
        <input value={form.name} onChange={set('name')} placeholder="Student ka naam *" maxLength={60} aria-label="Student name" />
        <select value={form.cls} onChange={set('cls')} aria-label="Class">
          <option value="">Class *</option>
          {Array.from({ length: 12 }, (_, i) => i + 1).map((c) => <option key={c} value={c}>Class {c}</option>)}
        </select>
        <input value={form.roll} onChange={set('roll')} placeholder="Roll no" maxLength={20} aria-label="Roll number" />
        <input value={form.village} onChange={set('village')} placeholder="Gaon / mohalla" maxLength={60} aria-label="Village" />
        <input value={form.parent_name} onChange={set('parent_name')} placeholder="Parent ka naam" maxLength={60} aria-label="Parent name" />
        <input value={form.parent_phone} onChange={set('parent_phone')} placeholder="Parent mobile (10 digit)" inputMode="tel" maxLength={16} aria-label="Parent mobile" />
        <select value={form.contact} onChange={set('contact')} aria-label="How to reach the parent">
          <option value="sms">📩 SMS (har phone par)</option>
          <option value="call">📞 Call (padhna mushkil ho)</option>
          <option value="whatsapp">WhatsApp</option>
        </select>
        <button className="btn btn-primary" disabled={busy}>{busy ? 'Jod rahe…' : '+ Student jodo'}</button>
      </form>
      {error && <div className="alert alert-error small" role="alert">{error}</div>}

      {!list ? <div className="spinner" /> : list.length === 0 ? (
        <p className="muted small">Abhi koi student nahi joda. Upar form se pehla student jodo.</p>
      ) : (
        <div className="table-wrap">
          <table className="students-table">
            <thead><tr><th>Student</th><th>Class / Roll</th><th>Parent</th><th>Performance</th><th>Parent se baat</th><th /></tr></thead>
            <tbody>
              {list.map((st) => {
                const p = st.performance
                const msg = parentMessage(st)
                const phone = st.parent_phone
                return [
                  <tr key={st.id}>
                    <th>{st.name}{st.village && <div className="muted small">📍 {st.village}</div>}</th>
                    <td>{st.cls}{st.roll ? ` / ${st.roll}` : ''}</td>
                    <td>{st.parent_name || '—'}{phone && <div className="muted small">{phone} · {CONTACT[st.contact]}</div>}</td>
                    <td>{p && p.pct !== null && p.pct !== undefined
                      ? <span className={`chip ${p.pct >= 60 ? 'chip-ok' : 'chip-bad'}`}>{p.pct}% · {p.quizzes} quiz</span>
                      : <span className="muted small">App use nahi kiya</span>}</td>
                    <td>
                      {phone ? (
                        <div className="contact-btns">
                          {/* Preferred channel first; all three always available */}
                          <a className={`btn btn-small ${st.contact === 'sms' ? 'btn-primary' : 'btn-ghost'}`} href={`sms:+91${phone}?body=${encodeURIComponent(msg)}`}>📩 SMS</a>
                          <a className={`btn btn-small ${st.contact === 'call' ? 'btn-primary' : 'btn-ghost'}`} href={`tel:+91${phone}`} onClick={() => setMsgFor(st.id)}>📞 Call</a>
                          <a className={`btn btn-small ${st.contact === 'whatsapp' ? 'btn-primary' : 'btn-ghost'}`} target="_blank" rel="noopener noreferrer" href={`https://wa.me/91${phone}?text=${encodeURIComponent(msg)}`}>WhatsApp</a>
                          <button className="btn btn-ghost btn-small" onClick={() => setMsgFor(msgFor === st.id ? null : st.id)}>💬 Message</button>
                        </div>
                      ) : <span className="muted small">Number nahi diya</span>}
                    </td>
                    <td><button className="link-btn small" onClick={() => remove(st)} aria-label={`Remove ${st.name}`}>Hatao</button></td>
                  </tr>,
                  msgFor === st.id && (
                    <tr key={`${st.id}-m`} className="detail-row">
                      <td colSpan={6}>
                        <p className="small"><strong>Parent ke liye message</strong> (call par yahi bolein, ya SMS bhejein):</p>
                        <p className="hindi">{msg}</p>
                        <div className="row">
                          <button className="btn btn-ghost btn-small" onClick={() => speak(msg)}>🔊 Suno</button>
                          <button className="btn btn-ghost btn-small" onClick={() => navigator.clipboard?.writeText(msg)}>Copy</button>
                        </div>
                      </td>
                    </tr>
                  ),
                ]
              })}
            </tbody>
          </table>
        </div>
      )}
      <p className="muted small">Parent ka number sirf teachers dekh sakte hain. SMS / Call aapke apne phone se jaata hai — VIDYA khud kuch nahi bhejta.</p>
    </>
  )
}

// Read the message aloud in Hindi (browser speech, works offline on most phones) — for a teacher who
// wants to hear what to say on a call, or to play it near a parent who cannot read.
function speak(text) {
  try {
    const u = new SpeechSynthesisUtterance(text)
    u.lang = 'hi-IN'
    u.rate = 0.95
    window.speechSynthesis.cancel()
    window.speechSynthesis.speak(u)
  } catch { /* no speech support */ }
}

function Teachers({ pin }) {
  const [d, setD] = useState(null)
  const [email, setEmail] = useState('')
  const [name, setName] = useState('')
  const [error, setError] = useState('')
  const load = () => api.teachers(pin).then(setD).catch((e) => setError(e.message))
  useEffect(() => { load() }, [pin]) // eslint-disable-line react-hooks/exhaustive-deps

  const add = async (e) => {
    e.preventDefault()
    setError('')
    if (!/^\S+@\S+\.\S+$/.test(email)) { setError('Sahi Google email likho.'); return }
    try { await api.addTeacher(pin, { email: email.trim(), name: name.trim() }); setEmail(''); setName(''); load() } catch (err) { setError(err.message) }
  }
  const remove = async (t) => {
    if (!window.confirm(`${t.email} ko teacher list se hatana hai?`)) return
    try { await api.removeTeacher(pin, t.email); load() } catch (e) { setError(e.message) }
  }

  return (
    <>
      <p className="small">
        Naye teacher ka <strong>Google email</strong> jodo. Woh login screen par "Teacher" chunkar usi Google account se login karein.
      </p>
      <p className={`small alert ${d?.strict ? 'alert-warn' : ''}`}>
        {d?.strict
          ? '🔒 Strict mode ON: sirf is list ke emails teacher ban sakte hain. List se hataya → dashboard turant band.'
          : 'ℹ️ Strict mode abhi OFF hai (demo): koi bhi Google account Teacher chun sakta hai. School mein use karne par server par STRICT_TEACHERS=1 karein — tab sirf ye list maani jayegi.'}
      </p>
      <form className="roster-form" onSubmit={add}>
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Teacher ka naam" maxLength={60} aria-label="Teacher name" />
        <input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="teacher@gmail.com *" type="email" maxLength={120} aria-label="Teacher email" />
        <button className="btn btn-primary">+ Teacher jodo</button>
      </form>
      {error && <div className="alert alert-error small" role="alert">{error}</div>}
      {!d ? <div className="spinner" /> : (
        <ul className="teacher-list">
          {(d.env_teachers || []).map((e) => <li key={e} className="small">👩‍🏫 {e} <span className="chip">server list</span></li>)}
          {d.teachers.map((t) => (
            <li key={t.email} className="small">
              👩‍🏫 {t.name ? `${t.name} · ` : ''}{t.email}{' '}
              <button className="link-btn small" onClick={() => remove(t)}>Hatao</button>
            </li>
          ))}
          {d.teachers.length === 0 && !(d.env_teachers || []).length && <li className="muted small">Abhi list khaali hai.</li>}
        </ul>
      )}
    </>
  )
}
