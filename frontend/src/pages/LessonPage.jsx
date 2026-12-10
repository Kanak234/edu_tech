// LessonPage.jsx — the study pack for one chapter: topic card + summary + doubt box on the left,
// tabs on the right (Visual memory · Notes · Quiz · Mind map · 3D Lab · Flashcards).
// FLOW: lesson comes from router state (just opened in Study) or GET /api/lecture/:id (shared link / offline).
import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { api, apiUrl } from '../api.js'
import NotesView from '../components/NotesView.jsx'
import QuizView from '../components/QuizView.jsx'
import MindMap from '../components/MindMap.jsx'
import SimLab from '../components/SimLab.jsx'
// Visual memory (picture story / memory palace) — the app's main theme, opened first
import VisualMemory from '../components/VisualMemory.jsx'
import Flashcards from '../components/Flashcards.jsx'
import DoubtBox from '../components/DoubtBox.jsx'
import ShareBar from '../components/ShareBar.jsx'
import { track } from '../student.js'

const TABS = [
  ['memory', '🖼️ Visual memory'],
  ['notes', '📝 Notes'],
  ['quiz', '🎯 Quiz'],
  ['mindmap', '🧠 Mind map'],
  ['lab', '🧪 3D Lab'],
  ['concepts', '🃏 Flashcards'],
]

const SESSION_KEY = 'vidya.lastLesson'

// Honest label of WHO produced this study pack (Gemini primary, Nemotron backup, or sample).
export function sourceLabel(source = '') {
  if (source === 'demo') return 'Offline notes (no AI)'
  const model = source.startsWith('nemotron') ? 'Nemotron (backup)' : source.startsWith('gemma') ? 'Gemma 4 (Google open model)' : 'Gemini'
  const via = source.endsWith('vision') ? 'photo' : 'syllabus topic'
  return `${model} · ${via}`
}

export default function LessonPage() {
  const { id } = useParams()
  const location = useLocation()
  const navigate = useNavigate()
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
  const [tab, setTab] = useState('memory') // picture story first: Dekho → Samjho → Yaad rakho
  const [retrying, setRetrying] = useState(false)

  // Offline pack open → one tap to try the full AI notes again (fresh call, not the cache).
  const retryAI = async () => {
    if (!lesson?.topic) return
    setRetrying(true)
    try {
      const fresh = await api.topicPack(lesson.topic.id, lesson.language, true)
      if (fresh.source !== 'demo') {
        setLesson(fresh)
        navigate(`/lesson/${encodeURIComponent(fresh.id)}`, { replace: true, state: { lesson: fresh } })
      }
      else setLesson({ ...lesson, notice: 'AI is still busy — the offline notes + quiz below still work. Try again in a minute.' })
    } catch {
      setLesson({ ...lesson, notice: 'AI is still busy — the offline notes + quiz below still work. Try again in a minute.' })
    } finally {
      setRetrying(false)
    }
  }

  // Count "chapter opened" once per lesson for the teacher's usage view.
  const lessonId = lesson?.id
  useEffect(() => {
    if (lessonId) track({ event: 'open', topic_id: lesson.topic?.id || '', title: lesson.topic?.title || lesson.title })
  }, [lessonId]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (lesson) {
      try { sessionStorage.setItem(SESSION_KEY, JSON.stringify(lesson)) } catch { /* ignore */ }
      // Saved lessons: fetch once by id so the offline service worker caches it (opens without internet later).
      if (lesson.source !== 'demo') fetch(apiUrl(`/api/lecture/${encodeURIComponent(lesson.id)}`)).catch(() => {})
      return
    }
    api.getLecture(id).then(setLesson).catch((e) => setError(e.message))
  }, [id, lesson])

  if (error) {
    return (
      <div className="center-card card">
        <h2>Lesson not found</h2>
        <p className="muted">{error}</p>
        <Link className="btn btn-primary" to="/learn">Study a topic</Link>
      </div>
    )
  }
  if (!lesson) return <div className="loading-page"><div className="spinner" /> Loading lesson…</div>

  return (
    <div className="lesson">
      <div className="lesson-head">
        <div>
          <p className="eyebrow">{lesson.subject || 'Topic'} · {lesson.language}</p>
          <h1>{lesson.title}</h1>
        </div>
        <div className="chips">
          <span className={`chip ${lesson.source === 'demo' ? 'chip-warn' : 'chip-ok'}`}>
            {sourceLabel(lesson.source)}
          </span>
          {lesson.cached && <span className="chip">⚡ cached</span>}
        </div>
      </div>
      {lesson.notice && (
        <div className="alert alert-warn row-between">
          <span>{lesson.notice}</span>
          {lesson.source === 'demo' && lesson.topic && (
            <button className="btn btn-ghost btn-small" onClick={retryAI} disabled={retrying}>
              {retrying ? 'Trying… (up to 1 min)' : '🔄 AI notes'}
            </button>
          )}
        </div>
      )}

      <div className="lesson-grid">
        <aside className="lesson-side">
          {lesson.topic ? (
            <div className="card topic-hero">
              <p className="eyebrow">Class {lesson.topic.cls} · {lesson.topic.subject}</p>
              <h3>{lesson.topic.title}</h3>
              <div className="row">
                {lesson.links?.ncert_textbook && <a className="btn btn-ghost btn-small" href={lesson.links.ncert_textbook} target="_blank" rel="noopener noreferrer">📘 NCERT textbook ↗</a>}
                {lesson.links?.diksha && <a className="btn btn-ghost btn-small" href={lesson.links.diksha} target="_blank" rel="noopener noreferrer">DIKSHA ↗</a>}
                <Link className="btn btn-ghost btn-small" to="/learn">← All topics</Link>
              </div>
            </div>
          ) : (
            <Link className="btn btn-ghost btn-small" to="/learn">← All topics</Link>
          )}
          <ShareBar lesson={lesson} />
          <div className="card">
            <h3>Summary</h3>
            <p>{lesson.summary}</p>
          </div>
          <DoubtBox lesson={lesson} />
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
            {tab === 'memory' && <VisualMemory lesson={lesson} onOpenLab={() => setTab('lab')} />}
            {tab === 'notes' && <NotesView notes={lesson.notes} language={lesson.language} />}
            {tab === 'quiz' && <QuizView lesson={lesson} />}
            {tab === 'mindmap' && <MindMap root={lesson.mindmap_root} branches={lesson.mindmap} />}
            {tab === 'lab' && <SimLab simulation={lesson.simulation} />}
            {tab === 'concepts' && <Flashcards key={lesson.id} concepts={lesson.key_concepts} />}
          </div>
        </section>
      </div>
    </div>
  )
}
