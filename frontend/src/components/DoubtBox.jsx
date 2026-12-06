// DoubtBox.jsx — "Doubt poochho": ask any question about THIS lecture.
// The answer comes with the exact second where the lecture explains it (▶ chip), so a doubt
// costs 10 seconds instead of re-watching 40 minutes. Backend: POST /api/doubt (lecture.py).
import { useState } from 'react'
import { api } from '../api.js'
import { fmtTime } from './VideoPlayer.jsx'
import MicButton from './MicButton.jsx'

export default function DoubtBox({ lesson, onSeek }) {
  const [q, setQ] = useState('')
  const [loading, setLoading] = useState(false)
  const [items, setItems] = useState([]) // [{q, answer, timestamp_sec, follow_up, source}]
  const [error, setError] = useState('')

  const ask = async (e) => {
    e.preventDefault()
    const question = q.trim()
    if (question.length < 3) return
    setLoading(true)
    setError('')
    try {
      const res = await api.askDoubt(lesson.id, question, lesson.language || 'english')
      setItems((list) => [{ q: question, ...res }, ...list])
      setQ('')
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="card doubt">
      <h3>🙋 Doubt poochho</h3>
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
            {it.timestamp_sec >= 0 && onSeek && (
              <button className="time-chip" onClick={() => onSeek(it.timestamp_sec)}>▶ Explained at {fmtTime(it.timestamp_sec)}</button>
            )}
            {['demo', 'offline'].includes(it.source) ? <span className="chip chip-warn">From chapter notes</span>
              : <span className="chip">{it.source?.startsWith('nemotron') ? 'AI answer (Nemotron backup)' : 'AI answer (Gemini)'}</span>}
          </div>
          {it.follow_up && <p className="small"><strong>Check yourself:</strong> {it.follow_up}</p>}
        </div>
      ))}
    </div>
  )
}
