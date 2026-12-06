// Home.jsx — "Lecture Lens" start page: paste a YouTube link, choose a language,
// press Analyze. FLOW: api.analyzeLecture() -> navigate to /lesson/<id> and pass the
// result along (router state) so the lesson page does not need to fetch it again.
import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api } from '../api.js'
import { isLowData } from '../settings.js'

const STEPS = [
  'Opening the video…',
  'Gemini is watching the lecture…',
  'Writing timestamped notes…',
  'Building quiz & mind map…',
  'Choosing a 3D simulation…',
]

export default function Home() {
  const navigate = useNavigate()
  const [url, setUrl] = useState('')
  const [language, setLanguage] = useState('english')
  const [loading, setLoading] = useState(false)
  const [step, setStep] = useState(0)
  const [error, setError] = useState('')
  const [recent, setRecent] = useState([])

  useEffect(() => {
    api.recentLectures().then(setRecent).catch(() => setRecent([]))
  }, [])

  // Rotate the loading message so a 30–60 s wait feels alive (UX for slow AI calls).
  useEffect(() => {
    if (!loading) return undefined
    const t = setInterval(() => setStep((s) => Math.min(s + 1, STEPS.length - 1)), 6000)
    return () => clearInterval(t)
  }, [loading])

  async function analyze(e, demo = false) {
    e?.preventDefault()
    setError('')
    const link = url.trim()
    if (!demo && !/^https?:\/\/(www\.|m\.)?(youtube\.com|youtu\.be)\//i.test(link)) {
      setError('Please paste a YouTube video link, e.g. https://www.youtube.com/watch?v=…')
      return
    }
    setLoading(true)
    setStep(0)
    try {
      const lesson = await api.analyzeLecture(demo ? 'https://youtu.be/sample00000' : link, language, { demo })
      navigate(`/lesson/${encodeURIComponent(lesson.id)}`, { state: { lesson } })
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="home">
      <section className="hero">
        <p className="eyebrow">Lecture Lens · Gemini on Google Cloud</p>
        <h1>
          Turn any YouTube lecture into <span className="grad">notes, quiz, mind map</span> and a{' '}
          <span className="grad">3D lab</span>.
        </h1>
        <p className="lead">
          Students already learn from YouTube. VIDYA makes that video active: timestamped notes, a quiz that sends you
          back to the exact minute you missed, and a simulation you can experiment with.
        </p>

        <form className="link-form" onSubmit={analyze}>
          <label htmlFor="yt" className="sr-only">YouTube lecture link</label>
          <input
            id="yt"
            type="url"
            inputMode="url"
            placeholder="Paste a YouTube lecture link…"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            disabled={loading}
            required
          />
          <label htmlFor="lang" className="sr-only">Output language</label>
          <select id="lang" value={language} onChange={(e) => setLanguage(e.target.value)} disabled={loading}>
            <option value="english">English</option>
            <option value="hinglish">Hinglish</option>
            <option value="hindi">हिन्दी</option>
          </select>
          <button className="btn btn-primary btn-lg" type="submit" disabled={loading}>
            {loading ? 'Analysing…' : 'Analyze lecture'}
          </button>
        </form>

        {loading && (
          <div className="progress-steps" aria-live="polite">
            <div className="spinner" />
            <span>{STEPS[step]}</span>
            <small>Long lectures can take up to a minute.</small>
          </div>
        )}
        {error && (
          <div className="alert alert-error" role="alert">
            {error}{' '}
            <button className="link-btn" onClick={(e) => analyze(e, true)}>Try the sample lesson instead</button>
          </div>
        )}
        {!loading && (
          <p className="muted small">
            No link handy? <button className="link-btn" onClick={(e) => analyze(e, true)}>Open a sample lesson</button>
          </p>
        )}
      </section>

      <section className="features">
        <Feature icon="📝" title="Timestamped notes" text="Every section links to the second it is taught." />
        <Feature icon="🎯" title="Smart quiz" text="Wrong answer? Jump straight to that part of the video." />
        <Feature icon="🧠" title="Mind map" text="The whole lecture on one screen." />
        <Feature icon="🧪" title="3D simulation" text="Move sliders and see the concept change live." />
        <Feature icon="🩺" title="NIDAN for teachers" text="Photo of a worksheet → the mistake pattern + practice." to="/nidan" />
        <Feature icon="📈" title="Progress" text="Weak concepts tracked across lectures." to="/progress" />
      </section>

      {recent.length > 0 && (
        <section>
          <h2 className="section-title">Recently analysed</h2>
          <div className="card-grid">
            {recent.map((r) => (
              <Link key={r.id} to={`/lesson/${encodeURIComponent(r.id)}`} className="card recent-card">
                {r.video_id && !isLowData() && (
                  <img src={`https://i.ytimg.com/vi/${r.video_id}/mqdefault.jpg`} alt={`Thumbnail: ${r.title}`} loading="lazy" />
                )}
                <div>
                  <strong>{r.title}</strong>
                  <span className="muted small">{r.subject} · {r.language}</span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}

function Feature({ icon, title, text, to }) {
  const body = (
    <>
      <span className="feature-icon" aria-hidden="true">{icon}</span>
      <strong>{title}</strong>
      <span className="muted">{text}</span>
    </>
  )
  return to ? <Link to={to} className="feature card">{body}</Link> : <div className="feature card">{body}</div>
}
