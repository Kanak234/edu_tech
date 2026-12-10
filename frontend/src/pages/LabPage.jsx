// LabPage.jsx — all 33 3D labs in one place (also our offline stage backup).
// Subject tabs (Physics / Chemistry / Biology / …) filter the list; class levels 6–12 are shown on every lab.
import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { getCatalog } from '../api.js'
import SimLab from '../components/SimLab.jsx'

const FIRST = { Physics: 'projectile', Chemistry: 'reaction', Biology: 'cell', Astronomy: 'solar_system', 'Computer Science': 'sorting', Maths: 'grapher', Geography: 'globe' }

export default function LabPage() {
  const [catalog, setCatalog] = useState(null)
  const [subject, setSubject] = useState('All')
  const [params] = useSearchParams()
  const simFromUrl = params.get('sim') // e.g. /lab?sim=dna from the Class 6–12 library
  // &p={"mode":2} = the chapter's starting view (e.g. Trigonometry opens the unit circle)
  const startParams = (() => { try { return JSON.parse(params.get('p') || 'null') } catch { return null } })()
  useEffect(() => { getCatalog().then(setCatalog).catch(() => setCatalog({})) }, [])
  const subjects = catalog ? ['All', ...new Set(Object.values(catalog).map((s) => s.subject))] : ['All']
  const count = (sub) => (catalog ? Object.values(catalog).filter((s) => sub === 'All' || s.subject === sub).length : 0)

  return (
    <div className="page">
      <p className="eyebrow">3D Lab · Class 6–12 + college</p>
      <h1>Dekho aur yaad rakho</h1>
      <p className="lead">Maths, physics, chemistry, biology, geography, astronomy and DSA — 33 labs. Move the sliders and watch the picture and the numbers change. Drag to rotate, scroll to zoom.</p>
      <div className="tabs subject-tabs" role="tablist">
        {subjects.map((s) => (
          <button key={s} role="tab" aria-selected={subject === s} className={`tab ${subject === s ? 'active' : ''}`} onClick={() => setSubject(s)}>
            {s} <span className="muted small">({count(s)})</span>
          </button>
        ))}
      </div>
      {/* key = subject → remount so the lab opens on the first experiment of that subject */}
      {/* key also changes when the catalog arrives, so the chapter's starting view (startParams) is applied */}
      <SimLab key={`${subject}-${catalog ? 1 : 0}`} standalone subject={subject}
        simulation={subject === 'All' && simFromUrl && startParams && catalog?.[simFromUrl]
          ? { template_id: simFromUrl, title: catalog[simFromUrl].title, explanation: '', try_this: [],
              params: { ...Object.fromEntries(Object.entries(catalog[simFromUrl].params).map(([k, v]) => [k, v.default])), ...startParams } }
          : null}
        initialTemplate={subject === 'All' && simFromUrl ? simFromUrl : FIRST[subject] || 'projectile'} />
    </div>
  )
}
