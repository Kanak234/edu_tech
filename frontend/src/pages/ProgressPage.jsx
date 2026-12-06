// ProgressPage.jsx — the student's own history: quiz scores over time and the concepts
// they get wrong most (= what to revise). Data comes only from this browser (progress.js).
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { clearAttempts, loadAttempts, weakConcepts } from '../progress.js'
import { deckSize, dueCards, nextDue } from '../revision.js'
import RevisionQuiz from '../components/RevisionQuiz.jsx'

export default function ProgressPage() {
  const [attempts, setAttempts] = useState(loadAttempts)
  const [due, setDue] = useState(() => dueCards())
  const [revising, setRevising] = useState(false)
  const upcoming = nextDue()

  // "Aaj revise karo" — spaced-repetition cards due today (revision.js).
  const revisionBlock = (
    <div className="card revise-today">
      <div className="row-between">
        <div>
          <h3>🔁 Aaj revise karo</h3>
          <p className="muted small">
            {due.length ? `${due.length} card${due.length > 1 ? 's' : ''} due today` : deckSize() ? `Next revision: ${new Date(upcoming).toLocaleDateString()}` : 'Wrong and tukka answers from quizzes will appear here.'}
            {' '}· {deckSize()} in your deck
          </p>
        </div>
        {due.length > 0 && !revising && <button className="btn btn-primary" onClick={() => setRevising(true)}>Start revision</button>}
      </div>
      {revising && <RevisionQuiz cards={due} onDone={() => { setRevising(false); setDue(dueCards()) }} />}
    </div>
  )
  const weak = weakConcepts(attempts)
  const avg = attempts.length ? Math.round((attempts.reduce((s, a) => s + a.score / a.total, 0) / attempts.length) * 100) : 0

  if (!attempts.length) {
    return (
      <div className="page">
        <h1>My progress</h1>
        {revisionBlock}
        <div className="card center-card">
          <p>Take a quiz on any lecture and your progress will show up here.</p>
          <Link to="/learn" className="btn btn-primary">Study a topic</Link>
        </div>
      </div>
    )
  }

  return (
    <div className="page">
      <p className="eyebrow">Saved in this browser only</p>
      <h1>My progress</h1>
      {revisionBlock}
      <div className="stats">
        <div className="card stat"><strong>{attempts.length}</strong><span>quizzes taken</span></div>
        <div className="card stat"><strong>{avg}%</strong><span>average score</span></div>
        <div className="card stat"><strong>{weak.length}</strong><span>concepts to revise</span></div>
      </div>

      <div className="report-grid">
        <div className="card">
          <h3>Revise these first</h3>
          {weak.length === 0 ? <p className="muted">No weak concepts — great work! 🎉</p> : (
            <ul className="weak-list">
              {weak.slice(0, 10).map((w) => (
                <li key={w.concept}>
                  <span>{w.concept}</span>
                  <span className="bar"><i style={{ width: `${(w.wrong / w.seen) * 100}%` }} /></span>
                  <span className="muted small">{w.wrong}/{w.seen} wrong</span>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="card">
          <h3>Recent quizzes</h3>
          <ul className="attempts">
            {attempts.slice(0, 15).map((a, i) => (
              <li key={i}>
                <Link to={`/lesson/${encodeURIComponent(a.lessonId)}`}>{a.title}</Link>
                <span className={a.score / a.total >= 0.6 ? 'chip chip-ok' : 'chip chip-bad'}>{a.score}/{a.total}</span>
                <span className="muted small">{new Date(a.date).toLocaleDateString()}</span>
              </li>
            ))}
          </ul>
          <button className="btn btn-ghost btn-small" onClick={() => { if (window.confirm('Clear all progress?')) { clearAttempts(); setAttempts([]) } }}>
            Clear history
          </button>
        </div>
      </div>
    </div>
  )
}
