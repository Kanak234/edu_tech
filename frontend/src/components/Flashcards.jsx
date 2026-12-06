// Flashcards.jsx — key concepts as flip cards (term on the front, meaning on the back).
// WHY: active recall ("say it before you flip") beats re-reading. Tap or press Enter to flip;
// "I knew it / Didn't know" sorts the deck so unknown cards come back first.
import { useState } from 'react'

export default function Flashcards({ concepts = [] }) {
  const [order, setOrder] = useState(() => concepts.map((_, i) => i))
  const [flipped, setFlipped] = useState(false)
  const [known, setKnown] = useState(0)
  if (!concepts.length) return <p className="muted">No key concepts for this topic.</p>

  const done = order.length === 0
  const card = done ? null : concepts[order[0]]
  const next = (knewIt) => {
    setFlipped(false)
    // Known -> leaves the pile. Not known -> goes to the back to try again.
    setOrder((o) => (knewIt ? o.slice(1) : [...o.slice(1), o[0]]))
    if (knewIt) setKnown((k) => k + 1)
  }
  const restart = () => { setOrder(concepts.map((_, i) => i)); setKnown(0); setFlipped(false) }

  return (
    <div className="flashcards">
      <p className="muted small">{known} / {concepts.length} known · say the meaning aloud, then flip</p>
      {done ? (
        <div className="card center-card">
          <h3>All {concepts.length} concepts done 🎉</h3>
          <button className="btn btn-ghost" onClick={restart}>Start again</button>
        </div>
      ) : (
        <>
          <button className={`flashcard ${flipped ? 'flipped' : ''}`} onClick={() => setFlipped((f) => !f)} aria-label={flipped ? 'Show term' : 'Show meaning'}>
            <span className="fc-face fc-front">{card.term}</span>
            <span className="fc-face fc-back">{card.explanation}</span>
          </button>
          <div className="row" style={{ justifyContent: 'center' }}>
            <button className="btn btn-ghost" onClick={() => next(false)}>❌ Didn't know</button>
            <button className="btn btn-primary" onClick={() => next(true)}>✅ I knew it</button>
          </div>
        </>
      )}
    </div>
  )
}
