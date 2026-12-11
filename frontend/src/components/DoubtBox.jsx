// DoubtBox.jsx — "Doubt poochho": ask any question about THIS lecture.
// The answer comes with the exact second where the lecture explains it (▶ chip), so a doubt
// costs 10 seconds instead of re-watching 40 minutes. Backend: POST /api/doubt (lecture.py).
// SEEKHO MODE (from research on Gemini Guided Learning + Khanmigo): the student can choose to get
// only the first step + a guiding question, then tap "Poora jawab" when ready. Thinking first =
// real learning, not copy-paste.
import { useState } from 'react'
import { api } from '../api.js'
import MicButton from './MicButton.jsx'

export default function DoubtBox({ lesson }) {
  const [q, setQ] = useState('')
  const [loading, setLoading] = useState(false)
  const [items, setItems] = useState([]) // [{q, answer, timestamp_sec, follow_up, source}]
  const [error, setError] = useState('')
  const [guided, setGuided] = useState(true) // Seekho mode ON by default: think first, then answer

  // mode: 'guided' (Seekho) or 'answer' (full answer). `again` = "Poora jawab" for an earlier doubt.
  const send = async (question, mode) => {
    const res = await api.askDoubt(lesson.id, question, lesson.language || 'english', mode)
    setItems((list) => [{ q: question, ...res, mode: res.mode || 'answer' }, ...list]) // offline answers are always full answers
  }
  const ask = async (e) => {
    e.preventDefault()
    const question = q.trim()
    if (question.length < 3) return
    setLoading(true)
    setError('')
    try {
      await send(question, guided ? 'guided' : 'answer')
      setQ('')
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="card doubt">
      <div className="row-between">
        <h3>🙋 Doubt poochho</h3>
        <div className="seg" role="group" aria-label="Answer style">
          <button type="button" className={guided ? 'on' : ''} aria-pressed={guided} onClick={() => setGuided(true)}>🧠 Seekho mode</button>
          <button type="button" className={!guided ? 'on' : ''} aria-pressed={!guided} onClick={() => setGuided(false)}>Seedha jawab</button>
        </div>
      </div>
      {guided && <p className="muted small">Seekho mode: pehle pehla kadam + ek sawal milega, khud socho — phir "Poora jawab" dabao.</p>}
      <form onSubmit={ask} className="doubt-form">
        <label htmlFor="doubt" className="sr-only">Your doubt about this lecture</label>
        <input id="doubt" value={q} maxLength={400} onChange={(e) => setQ(e.target.value)}
          placeholder="e.g. Why is the range maximum at 45°?" disabled={loading} />
        <MicButton language={lesson.language || 'english'} onText={(t) => setQ(t)} />
        <button className="btn btn-primary" disabled={loading || q.trim().length < 3}>{loading ? '…' : 'Ask'}</button>
      </form>
      {error && <div className="alert alert-error">{error}</div>}
      {items.map((it, i) => (
        <div key={i} className="doubt-answer">
          <p className="muted small">Q: {it.q}</p>
          <p className="answer-text">{it.answer}</p>
          <div className="row">
            {it.language && <span className="chip">Jawab: {{ english: 'English', hinglish: 'Hinglish', hindi: 'हिन्दी' }[it.language]}</span>}
            {['demo', 'offline'].includes(it.source) ? <span className="chip chip-warn">From chapter notes</span>
              : <span className="chip">{it.source?.startsWith('nemotron') ? 'AI answer (Nemotron backup)' : it.source?.startsWith('gemma') ? 'AI answer (Gemma, Google open model)' : 'AI answer (Gemini)'}</span>}
          </div>
          {it.follow_up && <p className="small"><strong>{it.mode === 'guided' ? '🤔 Socho:' : 'Check yourself:'}</strong> {it.follow_up}</p>}
          {it.mode === 'guided' && (
            <button className="btn btn-ghost btn-small" disabled={loading}
              onClick={async () => { setLoading(true); setError(''); try { await send(it.q, 'answer') } catch (err) { setError(err.message) } finally { setLoading(false) } }}>
              Poora jawab dikhao
            </button>
          )}
        </div>
      ))}
    </div>
  )
}
