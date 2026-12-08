// JoinCard.jsx — optional "Join your class": first name + class, so the teacher sees WHO studied.
// WHY optional: the app works fully without it (anonymous id only). Shown on the Study page.
// FLOW: Save -> saveStudent() (student.js) -> POST /api/activity {event: 'hello'} -> Firestore.
import { useState } from 'react'
import { getStudent, saveStudent } from '../student.js'

export default function JoinCard({ defaultClass }) {
  const [me, setMe] = useState(() => getStudent())
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState(me.name || '')
  const [cls, setCls] = useState(me.cls || defaultClass || '')

  if (me.name && !editing) {
    return (
      <div className="card join-card row-between">
        <span>👋 Hi <strong>{me.name}</strong>{me.cls ? ` · Class ${me.cls}` : ''} — your teacher can see your progress.</span>
        <button className="btn btn-ghost btn-small" onClick={() => setEditing(true)}>Change</button>
      </div>
    )
  }
  const save = (e) => {
    e.preventDefault()
    if (!name.trim()) return
    setMe(saveStudent(name, cls))
    setEditing(false)
  }
  return (
    <form className="card join-card row" onSubmit={save}>
      <strong>🎒 Join your class</strong>
      <input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} required
             placeholder="First name or roll no" aria-label="First name or roll number" />
      <select value={cls} onChange={(e) => setCls(e.target.value)} aria-label="Class">
        <option value="">Class</option>
        {[6, 7, 8, 9, 10, 11, 12].map((c) => <option key={c} value={c}>Class {c}</option>)}
      </select>
      <button className="btn btn-primary btn-small" type="submit">Save</button>
      <span className="muted small">Optional · only your first name and class</span>
    </form>
  )
}
