// LessonPage.jsx — the study pack for one lecture: video on the left, tabs on the right
// (Notes · Quiz · Mind map · 3D Lab · Concepts).
// FLOW: lesson comes from router state (just analysed) or GET /api/lecture/:id (opened later).
// Clicking any timestamp calls player.seek() so the video jumps to that second.
import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { api } from '../api.js'
import VideoPlayer from '../components/VideoPlayer.jsx'
import NotesView from '../components/NotesView.jsx'
import QuizView from '../components/QuizView.jsx'
import MindMap from '../components/MindMap.jsx'
import SimLab from '../components/SimLab.jsx'

const TABS = [
  ['notes', '📝 Notes'],
  ['quiz', '🎯 Quiz'],
  ['mindmap', '🧠 Mind map'],
  ['lab', '🧪 3D Lab'],
  ['concepts', '🔑 Concepts'],
]

const SESSION_KEY = 'vidya.lastLesson'

export default function LessonPage() {
  const { id } = useParams()
  const location = useLocation()
  const [lesson, setLesson] = useState(() => {
    if (location.state?.lesson?.id === id) return location.state.lesson
    try {
      // Demo lessons are not stored on the server; keep the last one for page refreshes.
      const saved = JSON.parse(sessionStorage.getItem(SESSION_KEY) || 'null')
      return saved?.id === id ? saved : null
    } catch {
      return null
    }
  })
  const [error, setError] = useState('')
  const [tab, setTab] = useState('notes')
  const playerRef = useRef(null)

  useEffect(() => {
    if (lesson) {
      try { sessionStorage.setItem(SESSION_KEY, JSON.stringify(lesson)) } catch { /* ignore */ }
      return
    }
    api.getLecture(id).then(setLesson).catch((e) => setError(e.message))
  }, [id, lesson])

  if (error) {
    return (
      <div className="center-card card">
        <h2>Lesson not found</h2>
        <p className="muted">{error}</p>
        <Link className="btn btn-primary" to="/">Analyse a lecture</Link>
      </div>
    )
  }
  if (!lesson) return <div className="loading-page"><div className="spinner" /> Loading lesson…</div>

  const hasVideo = Boolean(lesson.video_id)
  const seek = (sec) => {
    if (!hasVideo) return
    playerRef.current?.seek(sec)
    window.matchMedia('(max-width: 900px)').matches && window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <div className="lesson">
      <div className="lesson-head">
        <div>
          <p className="eyebrow">{lesson.subject || 'Lecture'} · {lesson.language}</p>
          <h1>{lesson.title}</h1>
        </div>
        <div className="chips">
          <span className={`chip ${lesson.source === 'demo' ? 'chip-warn' : 'chip-ok'}`}>
            {lesson.source === 'demo' ? 'Sample data' : lesson.source === 'gemini-transcript' ? 'Gemini · captions' : 'Gemini · video'}
          </span>
          {lesson.cached && <span className="chip">⚡ cached</span>}
        </div>
      </div>
      {lesson.notice && <div className="alert alert-warn">{lesson.notice}</div>}

      <div className="lesson-grid">
        <aside className="lesson-side">
          {hasVideo ? (
            <VideoPlayer ref={playerRef} videoId={lesson.video_id} title={lesson.title} />
          ) : (
            <div className="video-placeholder card">🎬 Sample lesson — no video attached</div>
          )}
          <div className="card">
            <h3>Summary</h3>
            <p>{lesson.summary}</p>
          </div>
        </aside>

        <section className="lesson-main">
          <div className="tabs" role="tablist">
            {TABS.map(([key, label]) => (
              <button
                key={key}
                role="tab"
                aria-selected={tab === key}
                className={`tab ${tab === key ? 'active' : ''}`}
                onClick={() => setTab(key)}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="tab-body" role="tabpanel">
            {tab === 'notes' && <NotesView notes={lesson.notes} onSeek={hasVideo ? seek : null} />}
            {tab === 'quiz' && <QuizView lesson={lesson} onSeek={hasVideo ? seek : null} />}
            {tab === 'mindmap' && <MindMap root={lesson.mindmap_root} branches={lesson.mindmap} />}
            {tab === 'lab' && <SimLab simulation={lesson.simulation} />}
            {tab === 'concepts' && (
              <dl className="concepts">
                {lesson.key_concepts.map((c) => (
                  <div key={c.term} className="card concept">
                    <dt>{c.term}</dt>
                    <dd>{c.explanation}</dd>
                  </div>
                ))}
              </dl>
            )}
          </div>
        </section>
      </div>
    </div>
  )
}
