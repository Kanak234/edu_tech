// VideoPage.jsx — "Video se notes" (Lecture Lens): paste a YouTube link, choose a language,
// press the button. Kept to ONE input + ONE button with a 3-step guide so anyone can use it. FLOW: api.analyzeLecture() -> navigate to /lesson/<id> and pass the
// result along (router state) so the lesson page does not need to fetch it again.
import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api } from '../api.js'
import { isLowData } from '../settings.js'

const STEPS = [
  'Opening the video…',
  'AI is reading the lecture…',
  'Writing timestamped notes…',
  'Building quiz & mind map…',
  'Choosing a 3D simulation…',
]

export default function VideoPage() {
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
    <div className="page narrow">
      <p className="eyebrow">🎥 Video se notes</p>
      <h1>Any YouTube lecture → notes + quiz</h1>

      {/* 3-step guide: the #1 confusion was "what do I paste where?" */}
      <ol className="steps3">
        <li><b>1</b><span>Open the lecture on YouTube → tap <b>Share</b> → <b>Copy link</b></span></li>
        <li><b>2</b><span>Paste the link in the box below</span></li>
        <li><b>3</b><span>Press <b>Make notes</b> and wait ~30 seconds</span></li>
      </ol>

      <form className="link-form" onSubmit={analyze}>
        <label htmlFor="yt" className="sr-only">YouTube lecture link</label>
        <input id="yt" type="url" inputMode="url" placeholder="Paste YouTube link here…" value={url}
          onChange={(e) => setUrl(e.target.value)} disabled={loading} required />
        <label htmlFor="lang" className="sr-only">Notes language</label>
        <select id="lang" value={language} onChange={(e) => setLanguage(e.target.value)} disabled={loading}>
          <option value="english">English</option>
          <option value="hinglish">Hinglish</option>
          <option value="hindi">हिन्दी</option>
        </select>
        <button className="btn btn-primary btn-lg" type="submit" disabled={loading}>
          {loading ? 'Working…' : 'Make notes'}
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
          {error}
          <div className="row" style={{ marginTop: 8 }}>
            <button className="btn btn-ghost btn-small" onClick={(e) => analyze(e, true)}>Open a sample lesson</button>
            <Link className="btn btn-ghost btn-small" to="/learn">Study the topic in Class 6–12 instead</Link>
          </div>
        </div>
      )}
      {!loading && !error && (
        <p className="muted small">
          Just want to see how it looks? <button className="link-btn" onClick={(e) => analyze(e, true)}>Open a sample lesson</button>
        </p>
      )}
      <p className="muted small">You get: notes with time links · quiz · mind map · flashcards · a 3D lab · ask-a-doubt.</p>

      {recent.length > 0 && (
        <section>
          <h2 className="section-title">Recently made</h2>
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
