// RevisionQuiz.jsx — today's spaced-repetition cards, one question at a time.
// Right -> the card comes back later (3, 7, 14 days); wrong -> tomorrow again. See revision.js.
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { markRevisedToday, practiceReview, review, sourceLink } from '../revision.js'

// mode 'due' = today's scheduled cards (moves cards between boxes); 'practice' = any time, extra practice.
export default function RevisionQuiz({ cards, onDone, mode = 'due' }) {
  const [i, setI] = useState(0)
  const [chosen, setChosen] = useState(null)
  const [right, setRight] = useState(0)
  if (i >= cards.length) {
    return (
      <div className="card center-card">
        <h3>Revision done: {right}/{cards.length} correct</h3>
        <p className="muted">{mode === 'due' ? 'Wrong ones will come back tomorrow, correct ones after a longer gap.' : 'Extra practice done. Wrong ones were moved to tomorrow.'}</p>
        <button className="btn btn-primary" onClick={onDone}>Close</button>
      </div>
    )
  }
  const card = cards[i]
  const q = card.q
  const answered = chosen !== null
  const pick = (j) => {
    if (answered) return
    setChosen(j)
    const ok = j === q.answer_index
    if (ok) setRight((r) => r + 1)
    if (mode === 'due') review(card.id, ok)
    else practiceReview(card.id, ok)
    markRevisedToday()
  }
  return (
    <div className="card revision">
      <p className="eyebrow">Card {i + 1} / {cards.length} · from <Link to={sourceLink(card)}>{card.title}</Link></p>
      <h3>{q.question}</h3>
      <div className="options">
        {q.options.map((opt, j) => (
          <button key={j} className={`option ${answered && j === q.answer_index ? 'correct' : ''} ${answered && j === chosen && j !== q.answer_index ? 'wrong' : ''}`}
            onClick={() => pick(j)} disabled={answered}>{opt}</button>
        ))}
      </div>
      {answered && (
        <div className={`explain ${chosen === q.answer_index ? 'ok' : 'bad'}`}>
          <p>{q.explanation}</p>
          {chosen !== q.answer_index && <p className="small"><Link to={sourceLink(card)}>📖 Study this again →</Link></p>}
          <button className="btn btn-primary" onClick={() => { setI(i + 1); setChosen(null) }}>Next</button>
        </div>
      )}
    </div>
  )
}
