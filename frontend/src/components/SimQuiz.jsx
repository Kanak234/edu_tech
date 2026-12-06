// SimQuiz.jsx — the "🎯 Quick quiz" panel inside every 3D lab.
// WHY: after playing with a simulation the student must USE what they saw (active recall).
// Questions come from sims/quiz.js and use the CURRENT slider values, so changing a slider and
// pressing "New quiz" gives new numbers. Wrong answers go to the revision deck (revision.js).
// FLOW: SimLab -> <SimQuiz templateId params title onClose> -> answer -> explanation -> next.
import { useMemo, useState } from 'react'
import { quizFor } from '../sims/quiz.js'
import { addToDeck } from '../revision.js'

export default function SimQuiz({ templateId, params, title, onClose }) {
  // Freeze the questions when the quiz opens (sliders may keep moving behind it).
  const questions = useMemo(() => quizFor(templateId, params), []) // eslint-disable-line react-hooks/exhaustive-deps
  const [i, setI] = useState(0)
  const [chosen, setChosen] = useState(null)
  const [score, setScore] = useState(0)

  if (!questions.length) return null
  const done = i >= questions.length
  const q = questions[i]

  const pick = (j) => {
    if (chosen !== null) return
    setChosen(j)
    if (j === q.answer) setScore((s) => s + 1)
    else {
      // same card format as lesson quizzes, so RevisionQuiz can show it later
      addToDeck(`lab-${templateId}`, `3D Lab: ${title}`, [{ question: q.q, options: q.options, answer_index: q.answer, explanation: q.explain }])
    }
  }
  const next = () => { setI(i + 1); setChosen(null) }

  return (
    <div className="card sim-quiz" role="dialog" aria-label="Quick quiz">
      <div className="row-between">
        <h4>🎯 Quick quiz {done ? '' : `· ${i + 1}/${questions.length}`}</h4>
        <button className="btn btn-ghost btn-small" onClick={onClose} aria-label="Close quiz">✕</button>
      </div>
      {done ? (
        <>
          <p className="quiz-score"><strong>{score}/{questions.length}</strong> correct {score === questions.length ? '🎉' : ''}</p>
          <p className="muted small">{score < questions.length ? 'Wrong answers were added to "Revise" — they will come back tomorrow.' : 'Change a slider and try again for new numbers.'}</p>
          <button className="btn btn-primary btn-small" onClick={onClose}>Done</button>
        </>
      ) : (
        <>
          <p className="quiz-q">{q.q}</p>
          <div className="quiz-options">
            {q.options.map((opt, j) => (
              <button key={j}
                className={`option ${chosen !== null && j === q.answer ? 'correct' : ''} ${chosen === j && j !== q.answer ? 'wrong' : ''}`}
                onClick={() => pick(j)} disabled={chosen !== null}>
                {opt}
              </button>
            ))}
          </div>
          {chosen !== null && (
            <div className={`explain ${chosen === q.answer ? 'ok' : 'bad'}`}>
              <p>{chosen === q.answer ? '✓ Correct. ' : '✗ Not quite. '}{q.explain}</p>
              <button className="btn btn-primary btn-small" onClick={next}>{i + 1 < questions.length ? 'Next →' : 'See score'}</button>
            </div>
          )}
        </>
      )}
    </div>
  )
}
