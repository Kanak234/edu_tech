// Home.jsx — the simple start screen. ONE question: "What do you want to do?"
// WHY: testers got lost in 7 nav tabs. Here each big tile says in plain words what it does
// and where it goes, so a first-time student (or a judge) knows where to tap in 5 seconds.
// FLOW: tile -> its page (Class 6–12, 3D Lab, Time Map, Teacher).
import { Link } from 'react-router-dom'
import { useUiLang } from '../i18n.js'
import { getSession } from '../auth.js'

// title/text below are the English originals; the screen uses i18n.js (tile.<k>.t / .d).
// Order = how often a student needs it. `hi` = one-line Hinglish hint for Hindi-medium students.
const TILES = [
  { to: '/learn', k: 'learn', icon: '📚', title: 'Study a topic', hi: 'Class 6–12 ka koi bhi chapter',
    text: 'Pick your class → topic. Get notes, quiz and ask any doubt (type or speak).' },
  { to: '/pyq', k: 'pyq', icon: '🔮', title: 'PYQ Predictor', hi: 'Board exam ke likely sawaal',
    text: '~10 years of board papers → pattern → likely questions. CBSE, JAC, Bihar — Class 10 & 12.' },
  { to: '/lab', k: 'lab', icon: '🧪', title: '3D Lab', hi: 'Khud karke dekho',
    text: '33 experiments — science, maths and geography you can move and see live.' },
  { to: '/map', k: 'map', icon: '🗺️', title: 'Time Map', hi: 'Itihaas ka naksha',
    text: 'See how the world map looked in any year — for History & Geography.' },
  { to: '/nidan', k: 'nidan', icon: '👩‍🏫', title: 'For teachers', hi: 'Copy ki photo → galti ka kaaran',
    text: 'Photo of a worksheet → why the child is making that mistake + practice.' },
]

export default function Home() {
  const { t: tr, lang } = useUiLang()
  // Students don't see the teacher tile (RBAC; role from the login screen, see auth.js).
  const isStudent = getSession()?.role === 'student'
  return (
    <div className="home">
      <section className="hero hero-simple">
        <h1>{tr('home.title1')} <span className="grad">{tr('home.title2')}</span>.</h1>
        <p className="lead">{tr('home.lead')}</p>
        <p className="ask-what">{tr('home.ask')}</p>
      </section>

      <section className="tiles">
        {TILES.filter((t) => !isStudent || t.to !== '/nidan').map((t) => (
          <Link key={t.to} to={t.to} className="tile card">
            <span className="tile-icon" aria-hidden="true">{t.icon}</span>
            <span className="tile-body">
              <strong>{tr(`tile.${t.k}.t`)}</strong>
              {lang !== 'hi' && <span className="tile-hi">{t.hi}</span>}
              <span className="muted small">{tr(`tile.${t.k}.d`)}</span>
            </span>
            <span className="tile-go" aria-hidden="true">→</span>
          </Link>
        ))}
      </section>

      <p className="muted small center">
        {tr('home.foot')} <Link to="/privacy">Privacy</Link>
      </p>
    </div>
  )
}
