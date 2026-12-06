// Home.jsx — the simple start screen. ONE question: "What do you want to do?"
// WHY: testers got lost in 7 nav tabs. Here each big tile says in plain words what it does
// and where it goes, so a first-time student (or a judge) knows where to tap in 5 seconds.
// FLOW: tile -> its page (Class 6–12, Video, 3D Lab, Time Map, Revision, Teacher).
import { Link } from 'react-router-dom'

// Order = how often a student needs it. `hi` = one-line Hinglish hint for Hindi-medium students.
const TILES = [
  { to: '/learn', icon: '📚', title: 'Study a topic', hi: 'Class 6–12 ka koi bhi chapter',
    text: 'Pick your class → topic. Get notes, quiz and ask any doubt (type or speak).' },
  { to: '/video', icon: '🎥', title: 'Notes from a YouTube video', hi: 'Video link do, notes lo',
    text: 'Paste a lecture link. Get notes, quiz and mind map.' },
  { to: '/lab', icon: '🧪', title: '3D Lab', hi: 'Khud karke dekho',
    text: '14 experiments — move sliders and see physics, chemistry, biology live.' },
  { to: '/map', icon: '🗺️', title: 'Time Map', hi: 'Itihaas ka naksha',
    text: 'See how the world map looked in any year — for History & Geography.' },
  { to: '/progress', icon: '🔁', title: 'Revise my mistakes', hi: 'Galat sawaal dobara',
    text: 'Questions you got wrong come back after 1, 3, 7, 14 and 21 days.' },
  { to: '/nidan', icon: '👩‍🏫', title: 'For teachers', hi: 'Copy ki photo → galti ka kaaran',
    text: 'Photo of a worksheet → why the child is making that mistake + practice.' },
]

export default function Home() {
  return (
    <div className="home">
      <section className="hero hero-simple">
        <h1>Padhai, <span className="grad">aasaan</span>.</h1>
        <p className="lead">Free study helper for Class 6–12. Works on any phone, even on slow internet.</p>
        <p className="ask-what">What do you want to do?</p>
      </section>

      <section className="tiles">
        {TILES.map((t) => (
          <Link key={t.to} to={t.to} className="tile card">
            <span className="tile-icon" aria-hidden="true">{t.icon}</span>
            <span className="tile-body">
              <strong>{t.title}</strong>
              <span className="tile-hi">{t.hi}</span>
              <span className="muted small">{t.text}</span>
            </span>
            <span className="tile-go" aria-hidden="true">→</span>
          </Link>
        ))}
      </section>

      <p className="muted small center">
        No sign-up. Your progress stays on your phone. <Link to="/privacy">Privacy</Link>
      </p>
    </div>
  )
}
