// LearnPage.jsx — "Class 6–12": the whole CBSE/NCERT syllabus as a topic library.
// Pick Class → Subject → Topic, then:
//   📘 Study pack  — AI notes + quiz + mind map + 3D lab for that topic (works offline with key points)
//   🙋 Ask        — type any question about the topic, get an answer (POST /api/doubt, "topic:<id>")
//   🧪 3D Lab / 🗺️ Time map — jump straight to the matching simulation or historical world map
// FLOW: GET /api/curriculum once → filter in the browser (fast on slow internet).
import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api } from '../api.js'
import JoinCard from '../components/JoinCard.jsx'
import MicButton from '../components/MicButton.jsx'
import { useUiLang } from '../i18n.js'

const CLASSES = [6, 7, 8, 9, 10, 11, 12]

function AskBox({ topic, language }) {
  const { t } = useUiLang()
  const [q, setQ] = useState('')
  const [ans, setAns] = useState(null)
  const [loading, setLoading] = useState(false)
  const [err, setErr] = useState('')
  const ask = async (e) => {
    e.preventDefault()
    if (q.trim().length < 3) return
    setLoading(true)
    setErr('')
    try {
      setAns(await api.askDoubt(`topic:${topic.id}`, q.trim(), language))
    } catch (x) {
      setErr(x.message)
    } finally {
      setLoading(false)
    }
  }
  return (
    <form className="ask-inline" onSubmit={ask}>
      <div className="doubt-form">
        <label className="sr-only" htmlFor={`ask-${topic.id}`}>Question about {topic.title}</label>
        <input id={`ask-${topic.id}`} value={q} maxLength={400} onChange={(e) => setQ(e.target.value)} placeholder={t('learn.askph')} />
        <MicButton language={language} onText={(t) => setQ(t)} />
        <button className="btn btn-primary btn-small" disabled={loading || q.trim().length < 3}>{loading ? '…' : t('learn.askbtn')}</button>
      </div>
      {err && <div className="alert alert-error">{err}</div>}
      {ans && (
        <div className="doubt-answer">
          <p className="answer-text">{ans.answer}</p>
          {ans.follow_up && <p className="small"><strong>{t('learn.check')}</strong> {ans.follow_up}</p>}
          {ans.language && <span className="chip">Jawab: {{ english: 'English', hinglish: 'Hinglish', hindi: 'हिन्दी' }[ans.language]}</span>}{' '}
          <span className="chip">{['demo', 'offline'].includes(ans.source) ? 'From chapter notes' : ans.source?.startsWith('nemotron') ? 'AI answer (Nemotron backup)' : ans.source?.startsWith('gemma') ? 'AI answer (Gemma, Google open model)' : 'AI answer (Gemini)'}</span>
        </div>
      )}
    </form>
  )
}

export default function LearnPage() {
  const { t: tr } = useUiLang()
  const navigate = useNavigate()
  const [topics, setTopics] = useState(null)
  const [error, setError] = useState('')
  const [cls, setCls] = useState(() => Number(sessionStorage.getItem('vidya.class')) || 9)
  const [subject, setSubject] = useState('All')
  const [query, setQuery] = useState('')
  const [language, setLanguage] = useState(() => localStorage.getItem('vidya.lang') || 'english')
  useEffect(() => { try { localStorage.setItem('vidya.lang', language) } catch { /* ignore */ } }, [language])
  const [open, setOpen] = useState(null) // topic id whose Ask box is open
  const [loadingId, setLoadingId] = useState(null)

  useEffect(() => { api.curriculum().then(setTopics).catch((e) => setError(e.message)) }, [])
  useEffect(() => { try { sessionStorage.setItem('vidya.class', String(cls)) } catch { /* ignore */ } }, [cls])

  const subjects = useMemo(() => ['All', ...new Set((topics || []).filter((t) => t.cls === cls).map((t) => t.subject))], [topics, cls])
  const list = useMemo(() => (topics || []).filter((t) =>
    t.cls === cls && (subject === 'All' || t.subject === subject) &&
    (!query || (t.title + ' ' + t.points.join(' ')).toLowerCase().includes(query.toLowerCase()))), [topics, cls, subject, query])

  const openPack = async (t) => {
    setLoadingId(t.id)
    setError('')
    try {
      let lesson
      try {
        lesson = await api.topicPack(t.id, language)
      } catch (e) {
        // 504 / 5xx / timeout = AI was slow → open the instant offline notes + quiz instead of an error.
        // (404 = unknown topic, 429 = too many requests, 0 = no internet → real errors, show them.)
        if (!(e.status === 504 || e.status >= 500)) throw e
        lesson = await api.offlinePack(t.id, language)
      }
      navigate(`/lesson/${encodeURIComponent(lesson.id)}`, { state: { lesson } })
    } catch (e) {
      setError(e.message)
    } finally {
      setLoadingId(null)
    }
  }

  return (
    <div className="page">
      <p className="eyebrow">{tr('learn.eyebrow')}</p>
      <h1>{tr('learn.title')}</h1>
      <ol className="steps3">
        <li><b>1</b><span>{tr('learn.s1')}</span></li>
        <li><b>2</b><span>{tr('learn.s2')}</span></li>
        <li><b>3</b><span>{tr('learn.s3')}</span></li>
      </ol>

      <JoinCard defaultClass={cls} />

      <div className="class-chips" role="tablist" aria-label="Class">
        {CLASSES.map((c) => (
          <button key={c} role="tab" aria-selected={cls === c} className={`class-chip ${cls === c ? 'active' : ''}`} onClick={() => { setCls(c); setSubject('All') }}>
            {tr('learn.class')} {c}
          </button>
        ))}
      </div>
      <div className="row learn-filters">
        <div className="seg">
          {subjects.map((s) => <button key={s} className={subject === s ? 'active' : ''} onClick={() => setSubject(s)}>{s === 'All' ? tr('learn.all') : s}</button>)}
        </div>
        <input className="learn-search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={tr('learn.search')} aria-label="Search topics" />
        <select value={language} onChange={(e) => setLanguage(e.target.value)} aria-label="Language">
          <option value="english">English</option><option value="hinglish">Hinglish</option><option value="hindi">हिन्दी</option>
        </select>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {!topics && !error && <div className="loading-page"><div className="spinner" /> {tr('learn.loading')}</div>}

      <div className="topic-grid">
        {list.map((t) => (
          <article key={t.id} className="card topic">
            <p className="eyebrow">{t.subject}</p>
            <h3>{t.title}</h3>
            <ul className="small muted">{t.points.map((p, i) => <li key={i}>{p}</li>)}</ul>
            <div className="row">
              <button className="btn btn-primary btn-small" onClick={() => openPack(t)} disabled={loadingId === t.id}>
                {loadingId === t.id ? tr('learn.preparing') : tr('learn.read')}
              </button>
              <button className="btn btn-ghost btn-small" onClick={() => setOpen(open === t.id ? null : t.id)}>{tr('learn.ask')}</button>
              {t.lab && <Link className="btn btn-ghost btn-small" to={`/lab?sim=${t.lab}${t.lab_params && Object.keys(t.lab_params).length ? `&p=${encodeURIComponent(JSON.stringify(t.lab_params))}` : ''}`}>🧪 3D Lab</Link>}
              {t.year && <Link className="btn btn-ghost btn-small" to={`/map?year=${t.year}`}>🗺️ Time map</Link>}
              <a className="btn btn-ghost btn-small" href={t.links.ncert_textbook} target="_blank" rel="noopener noreferrer">{tr('learn.book')}</a>
            </div>
            {open === t.id && <AskBox topic={t} language={language} />}
          </article>
        ))}
      </div>
      {topics && list.length === 0 && <p className="muted">{tr('learn.none')}</p>}
    </div>
  )
}
