// ProgressPage.jsx — the "Revise" page: spaced-repetition revision + the student's own history.
// v1.6 (why it changed): new wrong answers are due TOMORROW, so on the first day the old page had
// nothing to do and just sent students away. Now it always has something useful:
//   - "Revise today" (scheduled cards) AND "Practice now" (all cards, any time)
//   - a plan strip: how many cards come today / tomorrow / this week, and a daily streak 🔥
//   - every card in the deck with its stage (1→5 boxes) and a link back to its lesson or 3D lab
// Data stays in this browser only (progress.js, revision.js).
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { clearAttempts, loadAttempts, weakConcepts } from '../progress.js'
import { GAPS_DAYS, allCards, deckSize, dueCards, nextDue, schedule, sourceLink, streak } from '../revision.js'
import RevisionQuiz from '../components/RevisionQuiz.jsx'

const when = (t) => {
  const days = Math.round((t - Date.now()) / 86400000)
  return days <= 0 ? 'today' : days === 1 ? 'tomorrow' : `in ${days} days`
}

export default function ProgressPage() {
  const [attempts, setAttempts] = useState(loadAttempts)
  const [due, setDue] = useState(() => dueCards())
  const [mode, setMode] = useState(null) // null | 'due' | 'practice'
  const [, refresh] = useState(0)
  const upcoming = nextDue()
  const plan = schedule()
  const st = streak()
  const deck = allCards()
  const done = () => { setMode(null); setDue(dueCards()); refresh((n) => n + 1) }

  // Top block: streak + plan + the two buttons. Always gives the student something to do.
  const revisionBlock = (
    <div className="card revise-today">
      <div className="row-between">
        <div>
          <h3>🔁 Revise {st.count > 0 && <span className="streak" title={`Best: ${st.best} days`}>🔥 {st.count}-day streak</span>}</h3>
          <p className="muted small">
            {due.length ? `${due.length} card${due.length > 1 ? 's' : ''} due now` : deckSize() ? `Nothing due right now · next card ${when(upcoming)}` : 'Your deck is empty — wrong and tukka answers from any quiz (lessons or 3D labs) land here.'}
          </p>
        </div>
        {!mode && (
          <div className="row">
            {due.length > 0 && <button className="btn btn-primary" onClick={() => setMode('due')}>Revise today ({due.length})</button>}
            {deck.length > 0 && <button className="btn btn-ghost" onClick={() => setMode('practice')}>Practice now ({Math.min(deck.length, 10)})</button>}
          </div>
        )}
      </div>
      {deck.length > 0 && !mode && (
        <div className="plan-strip">
          <span><b>{plan.today}</b> today</span>
          <span><b>{plan.tomorrow}</b> tomorrow</span>
          <span><b>{plan.week}</b> this week</span>
          <span><b>{deck.length}</b> in deck</span>
        </div>
      )}
      {mode === 'due' && <RevisionQuiz cards={due} mode="due" onDone={done} />}
      {mode === 'practice' && <RevisionQuiz cards={deck.slice(0, 10)} mode="practice" onDone={done} />}
      {!deck.length && (
        <div className="row" style={{ marginTop: 8 }}>
          <Link to="/learn" className="btn btn-primary btn-small">Study a topic</Link>
          <Link to="/lab" className="btn btn-ghost btn-small">3D Lab quiz</Link>
        </div>
      )}
    </div>
  )

  // Every card with its Leitner stage (●●○○○ = box 2 of 5) and a link back to study it.
  const deckBlock = deck.length > 0 && !mode && (
    <div className="card">
      <h3>My revision deck</h3>
      <p className="muted small">Each right answer moves a card one step: 1 → 3 → 7 → 14 → 21 days. After the 21-day test it is mastered and leaves the deck.</p>
      <ul className="deck-list">
        {deck.slice(0, 30).map((c) => (
          <li key={c.id}>
            <span className="deck-q">{c.q.question}</span>
            <span className="deck-meta">
              <span className="boxes" aria-label={`stage ${c.box + 1} of ${GAPS_DAYS.length}`}>
                {GAPS_DAYS.map((_, i) => <i key={i} className={i <= c.box ? 'on' : ''} />)}
              </span>
              <span className="muted small">{when(c.due)}</span>
              <Link className="small" to={sourceLink(c)}>{c.title} →</Link>
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
  const weak = weakConcepts(attempts)
  const avg = attempts.length ? Math.round((attempts.reduce((s, a) => s + a.score / a.total, 0) / attempts.length) * 100) : 0

  if (!attempts.length) {
    return (
      <div className="page">
        <h1>Revise</h1>
        {revisionBlock}
        {deckBlock}
      </div>
    )
  }

  return (
    <div className="page">
      <p className="eyebrow">Saved in this browser only</p>
      <h1>Revise</h1>
      {revisionBlock}
      {deckBlock}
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
