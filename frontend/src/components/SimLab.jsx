// SimLab.jsx — the "3D Lab" panel: 3D canvas + sliders + live numbers + "Try this" tasks.
// Sliders are generated from the backend catalog (GET /api/simulations), so ranges are
// defined in ONE place (backend/app/simulations.py). Students can also switch to any
// other template from the dropdown.
import { useEffect, useMemo, useState } from 'react'
import { getCatalog } from '../api.js'
import SimCanvas from './SimCanvas.jsx'

const defaultsFor = (spec) => Object.fromEntries(Object.entries(spec.params).map(([k, v]) => [k, v.default]))

export default function SimLab({ simulation, standalone = false, subject = 'All', initialTemplate = 'projectile' }) {
  const [catalog, setCatalog] = useState(null)
  const [error, setError] = useState('')
  const [templateId, setTemplateId] = useState(simulation?.template_id || initialTemplate)
  const [params, setParams] = useState(simulation?.params || null)
  const [playing, setPlaying] = useState(true)
  const [resetKey, setResetKey] = useState(0)
  const [readouts, setReadouts] = useState([])
  const [legend, setLegend] = useState([])

  useEffect(() => {
    getCatalog().then(setCatalog).catch((e) => setError(e.message))
  }, [])

  // If no params yet (no AI simulation), start from the catalog defaults.
  useEffect(() => {
    if (catalog && !params) setParams(defaultsFor(catalog[templateId]))
  }, [catalog, params, templateId])

  const spec = catalog?.[templateId]
  const isAiPick = simulation && simulation.template_id === templateId
  const aiParams = useMemo(() => (isAiPick ? simulation.params : null), [isAiPick, simulation])

  if (error) return <div className="alert alert-error">Could not load simulations: {error}</div>
  if (!catalog || !params || !spec) return <div className="loading-page"><div className="spinner" /> Loading 3D lab…</div>

  const switchTemplate = (id) => {
    setReadouts([])
    setTemplateId(id)
    setParams(simulation?.template_id === id ? simulation.params : defaultsFor(catalog[id]))
    setPlaying(true)
  }

  return (
    <div className="simlab">
      {!simulation && !standalone && (
        <div className="alert alert-info">No simulation matched this lecture exactly — explore any of the 14 labs below.</div>
      )}
      <div className="simlab-top">
        <div>
          <h3>{isAiPick ? simulation.title : spec.title}</h3>
          <p className="chips"><span className="chip">{spec.subject}</span><span className="chip">{spec.classes}</span></p>
          <p className="muted">{isAiPick && simulation.explanation ? simulation.explanation : spec.description}</p>
        </div>
        <label className="select-label">
          <span className="sr-only">Choose simulation</span>
          <select value={templateId} onChange={(e) => switchTemplate(e.target.value)}>
            {/* Grouped by subject; class levels shown so students pick the right lab */}
            {[...new Set(Object.values(catalog).map((s) => s.subject))]
              .filter((sub) => subject === 'All' || sub === subject || Object.entries(catalog).some(([id, s]) => s.subject === sub && id === templateId))
              .map((sub) => (
                <optgroup key={sub} label={sub}>
                  {Object.entries(catalog).filter(([, s]) => s.subject === sub).map(([id, s]) => (
                    <option key={id} value={id}>{s.title} · {s.classes}{simulation?.template_id === id ? ' (AI pick)' : ''}</option>
                  ))}
                </optgroup>
              ))}
          </select>
        </label>
      </div>

      <div className="simlab-grid">
        <div className="sim-stage">
          <SimCanvas
            key={templateId}
            templateId={templateId}
            params={params}
            playing={playing}
            resetKey={resetKey}
            onReadouts={setReadouts}
            onLegend={setLegend}
          />
          <div className="sim-controls-overlay">
            <button className="btn btn-small" onClick={() => setPlaying((v) => !v)}>{playing ? '❚❚ Pause' : '▶ Play'}</button>
            <button className="btn btn-small" onClick={() => setResetKey((k) => k + 1)}>↺ Restart</button>
            {aiParams && (
              <button className="btn btn-small" onClick={() => { setParams(aiParams); setResetKey((k) => k + 1) }}>
                Lecture values
              </button>
            )}
          </div>
          {legend.length > 0 && (
            <div className="legend">
              {legend.map(([c, l]) => <span key={l}><i style={{ background: c }} />{l}</span>)}
            </div>
          )}
        </div>

        <div className="sim-panel">
          <div className="card">
            <h4>Controls</h4>
            {Object.entries(spec.params).map(([name, s]) => (
              <div key={name} className="slider">
                <label htmlFor={`p-${name}`}>
                  <span>{s.label}</span>
                  <strong>{Number(params[name]).toFixed(s.step >= 1 ? 0 : s.step >= 0.1 ? 1 : 2)} {s.unit}</strong>
                </label>
                <input
                  id={`p-${name}`}
                  type="range"
                  min={s.min}
                  max={s.max}
                  step={s.step}
                  value={params[name]}
                  onChange={(e) => setParams({ ...params, [name]: Number(e.target.value) })}
                />
              </div>
            ))}
          </div>
          <div className="card">
            <h4>Live values</h4>
            <dl className="readouts">
              {readouts.map(([k, v]) => (
                <div key={k}><dt>{k}</dt><dd>{v}</dd></div>
              ))}
            </dl>
          </div>
          {isAiPick && simulation.try_this?.length > 0 && (
            <div className="card">
              <h4>🧪 Try this</h4>
              <ol className="try-list">{simulation.try_this.map((t, i) => <li key={i}>{t}</li>)}</ol>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
