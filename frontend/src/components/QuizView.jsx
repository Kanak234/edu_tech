// QuizView.jsx — multiple-choice quiz with instant feedback.
// KEY FEATURE: a wrong answer shows "Rewatch at mm:ss" -> jumps the video to the
// exact moment that concept was taught (learning loop, not just a score).
// FLOW: on submit -> saveAttempt() (progress.js) -> My Progress page shows weak concepts.
import { useMemo, useState } from 'react'
import { saveAttempt } from '../progress.js'
import { fmtTime } from './VideoPlayer.jsx'

export default function QuizView({ lesson, onSeek }) {
  const questions = lesson.quiz || []
  const [answers, setAnswers] = useState({}) // question index -> chosen option index
  const [submitted, setSubmitted] = useState(false)

  const score = useMemo(
    () => questions.reduce((s, q, i) => s + (answers[i] === q.answer_index ? 1 : 0), 0),
    [answers, questions],
  )

  if (!questions.length) return <p className="muted">No quiz was generated for this video.</p>

  const submit = () => {
    setSubmitted(true)
    saveAttempt({
      lessonId: lesson.id,
      title: lesson.title,
      score: questions.reduce((s, q, i) => s + (answers[i] === q.answer_index ? 1 : 0), 0),
      total: questions.length,
      concepts: questions.map((q, i) => ({ concept: q.concept || 'General', correct: answers[i] === q.answer_index })),
    })
  }

  const retry = () => {
    setAnswers({})
    setSubmitted(false)
  }

  const allAnswered = questions.every((_, i) => answers[i] !== undefined)

  return (
    <div className="quiz">
      {submitted && (
        <div className={`score card ${score === questions.length ? 'score-perfect' : ''}`}>
          <strong>{score} / {questions.length}</strong>
          <span>
            {score === questions.length ? 'Perfect! 🎉' : score >= questions.length / 2 ? 'Good — revise the red ones.' : 'Rewatch the marked parts and try again.'}
          </span>
          <button className="btn btn-ghost" onClick={retry}>Retry</button>
        </div>
      )}
      {questions.map((q, i) => {
        const chosen = answers[i]
        return (
          <fieldset key={i} className="question card" disabled={submitted}>
            <legend>
              <span className="q-num">Q{i + 1}</span> {q.question}
            </legend>
            <div className="options">
              {q.options.map((opt, j) => {
                let cls = 'option'
                if (chosen === j) cls += ' chosen'
                if (submitted && j === q.answer_index) cls += ' correct'
                if (submitted && chosen === j && j !== q.answer_index) cls += ' wrong'
                return (
                  <label key={j} className={cls}>
                    <input type="radio" name={`q${i}`} checked={chosen === j} onChange={() => setAnswers({ ...answers, [i]: j })} />
                    <span>{opt}</span>
                  </label>
                )
              })}
            </div>
            {submitted && (
              <div className={`explain ${chosen === q.answer_index ? 'ok' : 'bad'}`}>
                <p>{chosen === q.answer_index ? '✓ Correct. ' : '✗ Not quite. '}{q.explanation}</p>
                {chosen !== q.answer_index && onSeek && (
                  <button className="time-chip" onClick={() => onSeek(q.timestamp_sec)}>
                    ▶ Rewatch at {fmtTime(q.timestamp_sec)}
                  </button>
                )}
              </div>
            )}
          </fieldset>
        )
      })}
      {!submitted && (
        <button className="btn btn-primary btn-lg" onClick={submit} disabled={!allAnswered}>
          {allAnswered ? 'Submit answers' : `Answer all ${questions.length} questions`}
        </button>
      )}
    </div>
  )
}
