// PyqPage.jsx — "PYQ Pattern Predictor": board ke ~10 saal ke paper -> pattern -> likely sawaal.
// Boards: CBSE, JAC (Jharkhand), Bihar Board — Class 10 & 12 (more boards = future update).
// TWO MODES (the result says honestly which one was used — `basis`):
//   📄 Papers paste kiye  -> backend pyq.analyze_papers() does REAL pattern recognition
//                           (chapter x year heatmap + repeated questions), then AI writes likely questions.
//   🤖 Kuch paste nahi    -> AI estimate from the board's general ~10-year pattern (labelled as estimate).
// FLOW: GET /api/pyq/options once -> form -> POST /api/pyq/predict -> heatmap + guess paper (printable).
import { useEffect, useState } from 'react'
import { api } from '../api.js'

// Shows the paste FORMAT only. Clearly marked as made-up practice text, NOT real board papers —
// we never pass invented text off as a real past paper.
const SAMPLE = `2019
1. Derive an expression for the electric field due to an electric dipole at a point on its axial line.
2. State Kirchhoff's laws. Use them to find the balance condition of a Wheatstone bridge.
3. Explain the photoelectric effect and write Einstein's photoelectric equation.
2020
1. State Gauss's law and find the electric field due to an infinite plane sheet of charge.
2. Using Biot-Savart law, find the magnetic field at the centre of a circular current loop.
3. Describe Young's double slit experiment and derive the expression for fringe width.
2021
1. Derive the expression for the electric field of a dipole at a point on its axial line.
2. Explain the working of a p-n junction diode as a full wave rectifier with a circuit diagram.
3. State Lenz's law and show that it follows the law of conservation of energy.`

const LANG_NAME = { english: 'English', hinglish: 'Hinglish', hindi: 'हिन्दी' }

function heat(n, max) {
  // 0 -> empty cell; more questions -> darker cell (works in light and dark theme via opacity)
  if (!n) return {}
  return { background: `rgba(99, 102, 241, ${0.25 + 0.75 * (n / max)})`, color: '#fff', fontWeight: 600 }
}

export default function PyqPage() {
  const [opts, setOpts] = useState(null)
  const [board, setBoard] = useState('jac')
  const [cls, setCls] = useState(12)
  const [subject, setSubject] = useState('Physics')
  const [language, setLanguage] = useState('hinglish')
  const [papers, setPapers] = useState('')
  const [showPaste, setShowPaste] = useState(false)
  const [res, setRes] = useState(null)
  const [loading, setLoading] = useState(false)
  const [err, setErr] = useState('')

  useEffect(() => { api.pyqOptions().then(setOpts).catch((e) => setErr(e.message)) }, [])
  const subjects = opts?.classes?.[String(cls)] || []
  // switching class -> pick that class's first subject (Class 10 has no "Physics")
  useEffect(() => { if (subjects.length && !subjects.includes(subject)) setSubject(subjects[0]) }, [cls, opts]) // eslint-disable-line react-hooks/exhaustive-deps

  const run = async (refresh = false) => {
    setLoading(true); setErr(''); if (!refresh) setRes(null)
    try {
      setRes(await api.pyqPredict({ board, cls, subject, language, papers: showPaste ? papers : '', refresh }))
    } catch (e) {
      setErr(e.status === 504 ? 'AI ne zyada time le liya — ek baar fir "Predict karo" dabao.' : e.message)
    } finally { setLoading(false) }
  }

  const a = res?.analysis
  const maxCell = a ? Math.max(1, ...a.chapters.flatMap((r) => Object.values(r.per_year))) : 1

  return (
    <div className="page">
      <p className="eyebrow">Class 10 & 12 · CBSE · JAC · Bihar Board</p>
      <h1>PYQ Pattern Predictor 🔮</h1>
      <p className="lead">Pichhle ~10 saal ke board papers ka pattern dekh kar — kaunsa chapter har saal aata hai, kaunsa sawaal repeat hota hai — is saal ke <b>likely sawaal</b>.</p>

      <div className="card stack">
        <div className="row">
          <label className="select-label">Board{' '}
            <select value={board} onChange={(e) => setBoard(e.target.value)}>
              {(opts?.boards || [{ id: 'cbse', name: 'CBSE' }, { id: 'jac', name: 'JAC' }, { id: 'bseb', name: 'Bihar Board' }]).map((b) =>
                <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          </label>
          <div className="seg" role="tablist" aria-label="Class">
            {[10, 12].map((c) => <button key={c} className={cls === c ? 'active' : ''} onClick={() => setCls(c)}>Class {c}</button>)}
          </div>
          <label className="select-label">Subject{' '}
            <select value={subject} onChange={(e) => setSubject(e.target.value)}>
              {subjects.map((s) => <option key={s}>{s}</option>)}
            </select>
          </label>
          <label className="select-label">Bhasha{' '}
            <select value={language} onChange={(e) => setLanguage(e.target.value)}>
              {Object.entries(LANG_NAME).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </label>
        </div>

        <label className="row small">
          <input type="checkbox" checked={showPaste} onChange={(e) => setShowPaste(e.target.checked)} />
          <span>Mere paas purane papers hain — paste karke <b>asli pattern</b> nikaalo (sabse accurate)</span>
        </label>
        {showPaste && (
          <div className="stack">
            <p className="small muted">Har paper se pehle ek line me sirf <b>saal</b> likho (jaise <code>2019</code>), phir us saal ke sawaal. Jitne zyada saal (10 tak), utna accha pattern.</p>
            <textarea rows={10} value={papers} maxLength={60000} onChange={(e) => setPapers(e.target.value)}
              placeholder={'2016\n1. ...\n2. ...\n2017\n1. ...'} aria-label="Previous year papers" style={{ width: '100%', fontFamily: 'inherit' }} />
            <div className="row">
              <button type="button" className="btn btn-ghost btn-small" onClick={() => { setCls(12); setSubject('Physics'); setPapers(SAMPLE) }}>Format dekho (sample)</button>
              <span className="small muted">Sample sirf format dikhane ke liye banaya gaya practice text hai — asli board paper nahi.</span>
            </div>
          </div>
        )}
        <button className="btn btn-primary" onClick={() => run(false)} disabled={loading || !subject}>
          {loading ? 'Pattern dekh rahe hain… (1 min tak)' : '🔮 Predict karo'}
        </button>
      </div>

      {err && <div className="alert alert-error">{err}</div>}

      {res && (
        <div className="stack" id="pyq-result">
          <div className="alert alert-warn small">
            ⚠️ Ye <b>prediction / guess paper</b> hai revision ke liye — leak paper nahi. Poora syllabus padhna zaroori hai.
          </div>
          <div className="row">
            <span className="chip">{res.board} · Class {res.cls} · {res.subject}</span>
            <span className="chip chip-ok">{res.basis === 'papers' ? `📄 ${a.years.length} saal ke pasted papers se pattern` : '🤖 AI estimate — board ka ~10 saal ka general pattern'}</span>
            <span className="chip">{res.source === 'offline' ? 'Offline guess' : `AI: ${res.source}`}</span>
          </div>
          {res.notice && <div className="alert alert-info small">{res.notice}</div>}

          {a && (
            <section className="card">
              <h2 className="section-title">Chapter × Saal heatmap</h2>
              <p className="small muted">{a.questions_read} sawaal padhe, {a.questions_matched} chapters se match hue. Gehra rang = us saal zyada sawaal.</p>
              <div className="table-wrap">
                <table className="admin-table">
                  <thead><tr><th>Chapter</th>{a.years.map((y) => <th key={y}>{y}</th>)}<th>Chance</th></tr></thead>
                  <tbody>
                    {a.chapters.filter((r) => r.total).map((r) => (
                      <tr key={r.chapter}>
                        <td>{r.chapter}</td>
                        {a.years.map((y) => <td key={y} style={{ textAlign: 'center', ...heat(r.per_year[y], maxCell) }}>{r.per_year[y] || ''}</td>)}
                        <td><span className={`chip ${r.chance === 'high' ? 'chip-bad' : r.chance === 'medium' ? 'chip-warn' : ''}`}>{r.chance}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {a.repeated.length > 0 && (
                <>
                  <h3>🔁 Repeat hone wale sawaal</h3>
                  <ul>{a.repeated.map((g, i) => <li key={i}><b>{g.years.join(', ')}:</b> {g.question} <span className="muted small">({g.chapter || '—'})</span></li>)}</ul>
                </>
              )}
            </section>
          )}

          {(res.hot_chapters?.length > 0 || res.pattern_notes?.length > 0) && (
            <section className="card">
              {res.hot_chapters?.length > 0 && <><h2 className="section-title">🔥 Sabse important chapters</h2>
                <div className="chips">{res.hot_chapters.map((c) => <span key={c} className="chip chip-warn">{c}</span>)}</div></>}
              {res.pattern_notes?.length > 0 && <><h3>Pattern</h3><ul>{res.pattern_notes.map((n, i) => <li key={i}>{n}</li>)}</ul></>}
            </section>
          )}

          <section className="card">
            <div className="row-between">
              <h2 className="section-title">📝 Likely sawaal ({res.questions.length})</h2>
              <div className="row">
                <button className="btn btn-ghost btn-small" onClick={() => window.print()}>🖨️ Print</button>
                {res.source !== 'offline' && <button className="btn btn-ghost btn-small" onClick={() => run(true)} disabled={loading}>🔄 Naya prediction</button>}
              </div>
            </div>
            <ol>
              {res.questions.map((q, i) => (
                <li key={i} style={{ marginBottom: '0.8rem' }}>
                  <div>{q.question}</div>
                  <div className="row small">
                    <span className={`chip ${q.likelihood === 'high' ? 'chip-bad' : 'chip-warn'}`}>{q.likelihood === 'high' ? 'High chance' : 'Medium chance'}</span>
                    <span className="chip">{q.marks} marks</span>
                    <span className="muted">{q.chapter}</span>
                  </div>
                  {q.why && <div className="small muted">↳ {q.why}</div>}
                </li>
              ))}
            </ol>
          </section>
        </div>
      )}

      <section className="card small muted">
        <b>Aage aa raha hai (future update):</b> {(opts?.future || ['More boards (UP, MP, WB, ICSE …)', 'Code Runner', 'NIDAN in the student app']).join(' · ')}
      </section>
    </div>
  )
}
