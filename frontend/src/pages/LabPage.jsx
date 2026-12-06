// LabPage.jsx — all 3D labs without needing a video (also our offline stage backup).
// Subject tabs (Physics / Chemistry / Biology / …) filter the list; class levels 6–12 are shown on every lab.
import { useEffect, useState } from 'react'
import { getCatalog } from '../api.js'
import SimLab from '../components/SimLab.jsx'

const FIRST = { Physics: 'projectile', Chemistry: 'molecule', Biology: 'cell', Astronomy: 'solar_system', 'Computer Science': 'sorting' }

export default function LabPage() {
  const [catalog, setCatalog] = useState(null)
  const [subject, setSubject] = useState('All')
  useEffect(() => { getCatalog().then(setCatalog).catch(() => setCatalog({})) }, [])
  const subjects = catalog ? ['All', ...new Set(Object.values(catalog).map((s) => s.subject))] : ['All']
  const count = (sub) => (catalog ? Object.values(catalog).filter((s) => sub === 'All' || s.subject === sub).length : 0)

  return (
    <div className="page">
      <p className="eyebrow">3D Lab · Class 6–12 + college</p>
      <h1>Experiment with concepts</h1>
      <p className="lead">Physics, chemistry, biology, astronomy and DSA. Move the sliders and watch the numbers change. Drag to rotate, scroll to zoom.</p>
      <div className="tabs subject-tabs" role="tablist">
        {subjects.map((s) => (
          <button key={s} role="tab" aria-selected={subject === s} className={`tab ${subject === s ? 'active' : ''}`} onClick={() => setSubject(s)}>
            {s} <span className="muted small">({count(s)})</span>
          </button>
        ))}
      </div>
      {/* key = subject → remount so the lab opens on the first experiment of that subject */}
      <SimLab key={subject} simulation={null} initialTemplate={FIRST[subject] || 'projectile'} standalone subject={subject} />
    </div>
  )
}
