// GapFix.jsx — NIDAN step 2 + 3: FIX the gap and VERIFY it, right after the diagnosis.
//
// WHY THIS EXISTS: most edu apps stop at "here are your marks" or "here is a practice sheet".
// VIDYA closes the loop: Diagnose (worksheet photo) -> Fix (the child solves the 5 practice
// questions made for HIS mistake, with hints and, for subtraction, place-value blocks that show
// borrowing) -> Verify (BEFORE vs AFTER score, saved for the teacher's dashboard).
//
// FLOW: NidanReport.jsx renders <GapFix report/> -> child answers one question at a time ->
// wrong once = hint (+ blocks), wrong twice = answer shown, move on -> at the end the score is
// compared with the worksheet score -> api.recheck() saves it (real reports only, not samples).
import { useMemo, useState } from 'react'
import { api } from '../api.js'

// Make answers comparable: "18 " == "18", "Eighteen."-style punctuation ignored,
// "18.0" == "18" (numbers compared as numbers). Text answers (Hindi/English words) compared
// after lower-casing and removing spaces/punctuation, so small typing differences don't fail a child.
export function sameAnswer(given, correct) {
  const clean = (s) => String(s ?? '').toLowerCase().replace(/[\s.,;:!?'"।()-]/g, '')
  const a = clean(given)
  const b = clean(correct)
  if (!a) return false
  const na = Number(a)
  const nb = Number(b)
  if (a !== '' && b !== '' && !Number.isNaN(na) && !Number.isNaN(nb)) return na === nb
  return a === b
}

// Find "52 − 27" / "52-27" inside a practice question so we can draw blocks for it.
// Returns null for anything else (word problems without two numbers, reading questions…).
export function parseSubtraction(q) {
  const m = String(q || '').match(/(\d{2,3})\s*[−–-]\s*(\d{1,3})/)
  if (!m) return null
  const a = Number(m[1])
  const b = Number(m[2])
  return a > b ? { a, b } : null
}

export default function GapFix({ report }) {
  const practice = report.practice || []
  const [started, setStarted] = useState(false)
  const [idx, setIdx] = useState(0)
  const [input, setInput] = useState('')
  const [wrongOnce, setWrongOnce] = useState(false) // 1st wrong try -> show hint + blocks
  const [reveal, setReveal] = useState(false) // 2nd wrong try -> show the answer
  const [results, setResults] = useState([]) // 'first' | 'second' | 'missed' per question
  const [saved, setSaved] = useState('') // '', 'saving', 'saved', 'local', 'error'

  // BEFORE = the worksheet score from the photo. Shown next to AFTER at the end.
  const before = report.score || { correct: 0, total: 0 }
  const isSubtraction = /subtraction/i.test(report.detected_subject || report.subject || '')
  const q = practice[idx]
  const blocks = useMemo(() => (isSubtraction && q ? parseSubtraction(q.question) : null), [isSubtraction, q])

  if (!practice.length) return null

  // Move to the next question and remember how this one went.
  const next = (outcome) => {
    const all = [...results, outcome]
    setResults(all)
    setInput('')
    setWrongOnce(false)
    setReveal(false)
    if (idx + 1 < practice.length) setIdx(idx + 1)
    else finish(all)
  }

  // VERIFY: save the AFTER score on the same report (teacher dashboard shows before -> after).
  // Sample reports are never saved (same rule as the diagnosis itself), so we only show it here.
  const finish = async (all) => {
    const correct = all.filter((r) => r !== 'missed').length
    const firstTry = all.filter((r) => r === 'first').length
    if (report.source === 'demo' || !report.id) { setSaved('local'); return }
    setSaved('saving')
    try {
      await api.recheck(report.id, { correct, total: all.length, first_try: firstTry })
      setSaved('saved')
    } catch {
      setSaved('error') // the child still sees the result; only the dashboard misses it
    }
  }

  const check = (e) => {
    e.preventDefault()
    if (!input.trim()) return
    if (sameAnswer(input, q.answer)) next(wrongOnce ? 'second' : 'first')
    else if (!wrongOnce) setWrongOnce(true)
    else setReveal(true)
  }

  // ---------- 1) Start card ----------
  if (!started) {
    return (
      <div className="card gapfix gapfix-start">
        <div>
          <p className="eyebrow">Step 2 · Gap fix karo</p>
          <h3>🔁 Ab bachcha khud practice kare — isi galti ke liye bane {practice.length} sawal</h3>
          <p className="muted">Galat hone par hint milega{isSubtraction ? ' aur blocks se udhaar (borrowing) dikhega' : ''}. End mein pehle vs ab ka score dikhega aur teacher dashboard mein save hoga.</p>
        </div>
        <button className="btn btn-primary" onClick={() => setStarted(true)}>Practice shuru karo →</button>
      </div>
    )
  }

  // ---------- 3) Result: BEFORE vs AFTER ----------
  if (results.length === practice.length) {
    const correct = results.filter((r) => r !== 'missed').length
    const firstTry = results.filter((r) => r === 'first').length
    const pctBefore = before.total ? Math.round((before.correct / before.total) * 100) : 0
    const pctAfter = Math.round((correct / results.length) * 100)
    const up = pctAfter > pctBefore
    return (
      <div className="card gapfix">
        <p className="eyebrow">Step 3 · Verify</p>
        <h3>{up ? '📈 Gap bharne laga hai!' : '🔁 Thoda aur practice chahiye'}</h3>
        <div className="compare">
          <Bar label="Pehle (worksheet)" value={pctBefore} text={`${before.correct}/${before.total}`} tone="bad" />
          <Bar label="Ab (gap-fix practice)" value={pctAfter} text={`${correct}/${results.length}`} tone="ok" />
        </div>
        <p className="muted small">
          Bina hint ke sahi: {firstTry}/{results.length} · hint ke baad sahi: {correct - firstTry}
          {' '}— bina hint wale jawab pakki samajh dikhate hain.
        </p>
        <p className="small">
          {saved === 'saving' && 'Teacher dashboard mein save ho raha hai…'}
          {saved === 'saved' && '✓ Teacher dashboard mein save ho gaya (pehle → ab).'}
          {saved === 'local' && 'Sample diagnosis hai, isliye ye score save nahi hota.'}
          {saved === 'error' && '⚠️ Save nahi ho paya (internet?). Score sirf is screen par hai.'}
        </p>
        <button className="btn btn-ghost btn-small" onClick={() => { setResults([]); setIdx(0); setSaved('') }}>
          Dobara practice karo
        </button>
      </div>
    )
  }

  // ---------- 2) One question at a time ----------
  const numeric = /^\s*-?\d+(\.\d+)?\s*$/.test(String(q.answer))
  return (
    <div className="card gapfix">
      <div className="row-between">
        <p className="eyebrow">Step 2 · Gap fix · Sawal {idx + 1}/{practice.length}</p>
        <div className="dots" aria-hidden="true">
          {practice.map((_, i) => (
            <span key={i} className={`dot ${results[i] === 'missed' ? 'bad' : results[i] ? 'ok' : i === idx ? 'now' : ''}`} />
          ))}
        </div>
      </div>
      <h3 className="gapfix-q">{q.question}</h3>

      <form className="row" onSubmit={check}>
        <label htmlFor="gapfix-answer" className="sr-only">Your answer</label>
        <input
          id="gapfix-answer"
          autoFocus
          value={input}
          inputMode={numeric ? 'numeric' : 'text'}
          maxLength={60}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Jawab likho"
          disabled={reveal}
        />
        {!reveal && <button className="btn btn-primary" disabled={!input.trim()}>Check</button>}
      </form>

      {wrongOnce && !reveal && <div className="alert alert-warn" role="status">Ek baar aur try karo. 💡 Hint: {q.hint}</div>}
      {reveal && (
        <div className="alert alert-error" role="status">
          Sahi jawab: <strong>{q.answer}</strong>. Koi baat nahi — isi tarah ka sawal dobara aayega.
          <div><button className="btn btn-ghost btn-small" onClick={() => next('missed')}>Aage badho →</button></div>
        </div>
      )}

      {/* Blocks only after a wrong try: first the child thinks alone, then we SHOW the idea. */}
      {blocks && wrongOnce && <BorrowBlocks key={idx} a={blocks.a} b={blocks.b} />}
    </div>
  )
}

// Horizontal bar for the BEFORE / AFTER comparison.
function Bar({ label, value, text, tone }) {
  return (
    <div className="cmp-row">
      <span className="cmp-label">{label}</span>
      <div className="cmp-track" role="img" aria-label={`${label}: ${text}`}>
        <div className={`cmp-fill ${tone}`} style={{ width: `${Math.max(value, 3)}%` }} />
      </div>
      <strong>{text}</strong>
    </div>
  )
}

// BorrowBlocks — place-value picture of "a − b" (the most common FLN gap: "1 ten = 10 ones").
// Tens = bundles, ones = loose sticks. If there are not enough ones to take away, the child
// presses "Ek bundle kholo" and one bundle turns into 10 sticks — exactly what borrowing means.
// WHY a picture: the diagnosis said the child sees columns separately; seeing the bundle open
// is the teacher's own "10-stick bundle" trick, now inside the app.
function BorrowBlocks({ a, b }) {
  const [opened, setOpened] = useState(0) // how many tens bundles were opened into ones
  const tens = Math.floor(a / 10) - opened
  const ones = (a % 10) + opened * 10
  const needOnes = b % 10
  const enough = ones >= needOnes
  return (
    <div className="blocks" aria-label={`${a} as ${tens} tens and ${ones} ones`}>
      <p className="small">
        <strong>{a}</strong> = {tens} das (bundle) + {ones} ekai (stick). Ekai mein se <strong>{needOnes}</strong> ghatana hai.
      </p>
      <div className="blocks-row">
        <div className="blocks-group">
          {Array.from({ length: Math.min(tens, 12) }).map((_, i) => <span key={i} className="bundle" title="10" />)}
          {tens > 12 && <span className="small muted">+{tens - 12}</span>}
          <span className="blocks-cap">das</span>
        </div>
        <div className="blocks-group">
          {Array.from({ length: ones }).map((_, i) => <span key={i} className={`stick ${i < needOnes && enough ? 'take' : ''}`} />)}
          <span className="blocks-cap">ekai</span>
        </div>
      </div>
      {enough ? (
        <p className="small ok-text">
          ✓ Ab {ones} − {needOnes} = {ones - needOnes} ekai. Das wale mein {tens} bache, unme se {Math.floor(b / 10) % 10} ghatao.
        </p>
      ) : (
        <div className="row">
          <p className="small warn-text">{ones} mein se {needOnes} nahi ghat sakta → udhaar lo!</p>
          <button type="button" className="btn btn-ghost btn-small" onClick={() => setOpened(opened + 1)} disabled={tens < 1}>
            📦 Ek bundle kholo (1 das = 10 ekai)
          </button>
        </div>
      )}
    </div>
  )
}
