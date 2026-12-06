// QuizView.jsx — multiple-choice quiz with instant feedback.
// KEY FEATURES:
//  1. Wrong answer -> "Rewatch at mm:ss" jumps the video to the exact second it was taught.
//  2. TUKKA DETECTOR: for each answer the student marks "Pakka" (sure) or "Tukka" (guess).
//     A correct tukka is NOT counted as learnt — it goes to revision like a wrong answer.
//     WHY: normal quizzes reward lucky guesses; this one shows what you really know.
//  3. Keyboard: 1–4 choose an option, G toggles tukka, Enter submits (fast on laptops).
// FLOW: submit -> saveAttempt() (progress.js) + addToDeck() (revision.js spaced repetition).
import { useEffect, useMemo, useState } from 'react'
import { saveAttempt } from '../progress.js'
import { addToDeck } from '../revision.js'
import { fmtTime } from './VideoPlayer.jsx'

export default function QuizView({ lesson, onSeek }) {
  const questions = lesson.quiz || []
  const [answers, setAnswers] = useState({}) // question index -> chosen option index
  const [guess, setGuess] = useState({}) // question index -> true if "tukka"
  const [submitted, setSubmitted] = useState(false)

  const isRight = (i) => answers[i] === questions[i].answer_index
  const score = useMemo(() => questions.reduce((s, _q, i) => s + (isRight(i) ? 1 : 0), 0), [answers, questions]) // eslint-disable-line react-hooks/exhaustive-deps
  const luckyGuesses = questions.filter((_q, i) => isRight(i) && guess[i]).length
  const allAnswered = questions.every((_, i) => answers[i] !== undefined)

  const submit = () => {
    if (!allAnswered || submitted) return
    setSubmitted(true)
    saveAttempt({
      lessonId: lesson.id,
      title: lesson.title,
      score,
      total: questions.length,
      // A lucky guess counts as "not yet learnt" for the weak-concept list.
      concepts: questions.map((q, i) => ({ concept: q.concept || 'General', correct: isRight(i) && !guess[i] })),
    })
    addToDeck(lesson.id, lesson.title, questions.filter((_q, i) => !isRight(i) || guess[i]))
  }

  // Keyboard shortcuts act on the first unanswered question (or the last one).
  useEffect(() => {
    if (submitted) return undefined
    const onKey = (e) => {
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName) && e.target.type !== 'radio') return
      const current = questions.findIndex((_q, i) => answers[i] === undefined)
      const idx = current === -1 ? questions.length - 1 : current
      if (/^[1-4]$/.test(e.key)) setAnswers((a) => ({ ...a, [idx]: Number(e.key) - 1 }))
      else if (e.key.toLowerCase() === 'g') {
        // G marks the question you JUST answered (the last answered one) as tukka.
        const answered = questions.map((_q, i) => i).filter((i) => answers[i] !== undefined)
        const target = answered.length ? answered[answered.length - 1] : 0
        setGuess((g) => ({ ...g, [target]: !g[target] }))
      } else if (e.key === 'Enter') submit()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }) // re-bind each render so the handler sees the latest state

  if (!questions.length) return <p className="muted">No quiz was generated for this video.</p>

  const retry = () => {
    setAnswers({})
    setGuess({})
    setSubmitted(false)
  }

  return (
    <div className="quiz">
      {!submitted && (
        <p className="muted small">
          Tip: mark <strong>Tukka</strong> if you are guessing — lucky guesses are sent to revision.
          Keys: <kbd>1</kbd>–<kbd>4</kbd> choose · <kbd>G</kbd> tukka · <kbd>Enter</kbd> submit
        </p>
      )}
      {submitted && (
        <div className={`score card ${score === questions.length && !luckyGuesses ? 'score-perfect' : ''}`}>
          <strong>{score} / {questions.length}</strong>
          <span>
            {luckyGuesses > 0 && <>⚠️ {luckyGuesses} of these were tukka — added to revision. </>}
            {score === questions.length && !luckyGuesses ? 'Perfect, and you were sure! 🎉'
              : score >= questions.length / 2 ? 'Good — wrong and tukka answers will come back for revision.'
                : 'Rewatch the marked parts and try again.'}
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
            <div className="confidence" role="group" aria-label="How sure are you?">
              <button type="button" className={!guess[i] ? 'active' : ''} onClick={() => setGuess({ ...guess, [i]: false })}>✅ Pakka</button>
              <button type="button" className={guess[i] ? 'active tukka' : ''} onClick={() => setGuess({ ...guess, [i]: true })}>🎲 Tukka</button>
            </div>
            {submitted && (
              <div className={`explain ${isRight(i) ? 'ok' : 'bad'}`}>
                <p>
                  {isRight(i) ? (guess[i] ? '✓ Correct — but it was a tukka. ' : '✓ Correct. ') : '✗ Not quite. '}
                  {q.explanation}
                </p>
                {(!isRight(i) || guess[i]) && onSeek && (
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
