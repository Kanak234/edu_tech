// NidanReport.jsx — shows one NIDAN diagnosis: score, pattern, item-by-item check,
// practice set (answers hidden until "Show answers"), teacher tip and parent message.
import { useState } from 'react'
// GapFix = step 2 (fix) + step 3 (verify) of the NIDAN loop, shown right under the diagnosis.
import GapFix from './GapFix.jsx'

export const prettyError = (e) => (e || '').replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())

export default function NidanReport({ report }) {
  const [showAnswers, setShowAnswers] = useState(false)
  const [copied, setCopied] = useState(false)
  const { score } = report

  const copyParent = async () => {
    try {
      await navigator.clipboard.writeText(report.parent_message_hindi)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch { /* ignore */ }
  }

  return (
    <div className="report">
      {report.source === 'demo' && <div className="alert alert-warn">Sample diagnosis — not from your photo.</div>}
      <div className="report-head card">
        <div>
          <p className="eyebrow">{report.student} · Class {report.grade || '?'} · {prettyError(report.detected_subject)}</p>
          <h2>{report.learning_level || 'Diagnosis'}</h2>
          <p>{report.root_cause}</p>
        </div>
        <div
          className="score-ring"
          aria-label={`Score ${score.correct} of ${score.total}`}
          style={{ background: `conic-gradient(var(--accent) 0 ${score.total ? (score.correct / score.total) * 100 : 0}%, var(--line) 0)` }}
        >
          <strong>{score.correct}/{score.total}</strong>
          <span>correct</span>
        </div>
      </div>

      {report.error_patterns.length > 0 && (
        <div className="patterns">
          {report.error_patterns.map((p) => (
            <div key={p.error_type} className="card pattern">
              <span className="chip chip-bad">{p.count}×</span>
              <div>
                <strong>{prettyError(p.error_type)}</strong>
                <p className="muted">{p.description}</p>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Diagnose -> FIX -> VERIFY: the child practises this exact gap now, not "some day". */}
      <GapFix key={report.id || 'demo'} report={report} />

      {/* Teacher dashboard only: the practice score saved after Gap Fix (before -> after). */}
      {report.recheck && (
        <p className="chip chip-ok">
          🔁 Gap-fix practice: {report.recheck.correct}/{report.recheck.total} (worksheet was {score.correct}/{score.total})
        </p>
      )}

      <div className="card">
        <h3>Answer-by-answer check</h3>
        <div className="table-wrap">
          <table className="items">
            <thead><tr><th>Question</th><th>Child wrote</th><th>Correct</th><th>Why</th></tr></thead>
            <tbody>
              {report.items.map((it, i) => (
                <tr key={i} className={it.is_correct ? 'ok' : 'bad'}>
                  <td>{it.question}</td>
                  <td>{it.is_correct ? '✓' : '✗'} {it.child_answer}</td>
                  <td>{it.correct_answer}</td>
                  <td>{it.is_correct ? '' : <><span className="chip">{prettyError(it.error_type)}</span> {it.explanation}</>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="report-grid">
        <div className="card">
          <div className="row-between">
            <h3>🎯 Practice for this child</h3>
            <button className="btn btn-ghost btn-small" onClick={() => setShowAnswers((v) => !v)}>
              {showAnswers ? 'Hide answers' : 'Show answers'}
            </button>
          </div>
          <ol className="practice">
            {report.practice.map((p, i) => (
              <li key={i}>
                <strong>{p.question}</strong>
                <span className="muted small">Hint: {p.hint}</span>
                {showAnswers && <span className="answer">Answer: {p.answer}</span>}
              </li>
            ))}
          </ol>
          <button className="btn btn-ghost btn-small" onClick={() => window.print()}>Print practice sheet</button>
        </div>
        <div className="stack">
          <div className="card">
            <h3>👩‍🏫 Teacher tip</h3>
            <p>{report.teacher_tip}</p>
          </div>
          <div className="card">
            <h3>📱 Message for parents</h3>
            <p className="hindi">{report.parent_message_hindi}</p>
            <div className="row">
              <button className="btn btn-ghost btn-small" onClick={copyParent}>{copied ? '✓ Copied' : 'Copy'}</button>
              {/* SMS first: works on basic phones in villages (no WhatsApp needed); opens the teacher's own SMS app */}
              <a className="btn btn-ghost btn-small" href={`sms:?body=${encodeURIComponent(report.parent_message_hindi)}`}>📩 SMS</a>
              <a className="btn btn-ghost btn-small" target="_blank" rel="noopener noreferrer"
                 href={`https://wa.me/?text=${encodeURIComponent(report.parent_message_hindi)}`}>WhatsApp</a>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
