// QuizView.jsx — multiple-choice quiz with instant feedback.
// KEY FEATURES:
//  1. Wrong answer -> the explanation shows right away, and the question goes to revision.
//  2. TUKKA DETECTOR: for each answer the student marks "Pakka" (sure) or "Tukka" (guess).
//     A correct tukka is NOT counted as learnt — it goes to revision like a wrong answer.
//     WHY: normal quizzes reward lucky guesses; this one shows what you really know.
//  3. Keyboard: 1–4 choose an option, G toggles tukka, Enter submits (fast on laptops).
// FLOW: submit -> saveAttempt() (progress.js) + addToDeck() (revision.js spaced repetition).
import { useEffect, useMemo, useState } from 'react'
import { saveAttempt } from '../progress.js'
import { addToDeck } from '../revision.js'
import { track } from '../student.js'

//  4. "Sirf galat wale": after submit, retry ONLY the wrong + tukka questions — the fastest way to fix
//     weak spots (no time wasted on what you already know). Back to all questions with "Retry all".
export default function QuizView({ lesson }) {
  const all = lesson.quiz || []
  const [only, setOnly] = useState(null) // null = all questions; else array of original indexes
  const questions = useMemo(() => (only ? only.map((i) => all[i]) : all), [only, all])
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
    // Teacher's usage view: score of this quiz round (no answers, no names unless the student joined).
    track({ event: 'quiz', topic_id: lesson.topic?.id || '', title: lesson.topic?.title || lesson.title, score, total: questions.length })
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

  if (!questions.length) return <p className="muted">No quiz was generated for this topic.</p>

  const retry = () => {
    setOnly(null)
    setAnswers({})
    setGuess({})
    setSubmitted(false)
  }

  // Original indexes of the questions that were wrong or a lucky guess in this round.
  const weak = questions.map((_q, i) => i).filter((i) => !isRight(i) || guess[i])
  const retryWeak = () => {
    const base = only || all.map((_q, i) => i)
    setOnly(weak.map((i) => base[i]))
    setAnswers({})
    setGuess({})
    setSubmitted(false)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <div className="quiz">
      {only && !submitted && <p className="chip chip-warn">Practice round: only the {questions.length} you got wrong / guessed</p>}
      {!submitted && (
        <p className="muted small">
          Tip: mark <strong>Tukka</strong> if you are guessing — lucky guesses don't count as learnt.
          Keys: <kbd>1</kbd>–<kbd>4</kbd> choose · <kbd>G</kbd> tukka · <kbd>Enter</kbd> submit
        </p>
      )}
      {submitted && (
        <div className={`score card ${score === questions.length && !luckyGuesses ? 'score-perfect' : ''}`}>
          <strong>{score} / {questions.length}</strong>
          <span>
            {luckyGuesses > 0 && <>⚠️ {luckyGuesses} of these were tukka — read their explanations again. </>}
            {score === questions.length && !luckyGuesses ? 'Perfect, and you were sure! 🎉'
              : score >= questions.length / 2 ? 'Good — read the explanations of the wrong and tukka ones once more.'
                : 'Read the notes for the wrong ones and try again.'}
          </span>
          <div className="row">
            {weak.length > 0 && <button className="btn btn-primary" onClick={retryWeak}>🎯 Sirf galat wale ({weak.length})</button>}
            <button className="btn btn-ghost" onClick={retry}>Retry all</button>
          </div>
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
