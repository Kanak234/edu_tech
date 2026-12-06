// MapPage.jsx — "Time Map": how the world's states and empires looked at different times.
// History + Geography + Civics in one view: pick an era → see borders, read what was happening
// (India first, then the world), tap a region to see its name.
//
// DATA: open historical border data from github.com/aourednik/historical-basemaps (GPL-3.0),
// loaded at runtime straight from GitHub — we do not copy it into this repo. Borders are
// approximate (especially for ancient times), which the page says clearly.
// DRAWING: our own equirectangular SVG (x = longitude, y = −latitude) — no map library needed.
import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'

const DATA_URL = (key) => `https://raw.githubusercontent.com/aourednik/historical-basemaps/master/geojson/world_${key}.geojson`

// Era list (key = file name part). Notes are short, exam-friendly and India-first.
const ERAS = [
  { key: 'bc3000', label: '3000 BCE', note: 'Early river-valley civilisations: Mesopotamia (Sumer) and Egypt; the Indus (Harappan) civilisation grows in the north-west of the subcontinent.' },
  { key: 'bc1000', label: '1000 BCE', note: 'Later Vedic period in north India; use of iron spreads. Assyria and Zhou China are major powers.' },
  { key: 'bc323', label: '323 BCE', note: 'Alexander dies; soon after, Chandragupta Maurya founds the Mauryan empire (c. 321 BCE). Magadha is the leading state of north India.' },
  { key: 'bc1', label: '1 BCE', note: 'The Roman Empire under Augustus and the Han dynasty in China. In India, the Satavahanas rule the Deccan and trade with Rome flourishes.' },
  { key: '400', label: '400 CE', note: 'The Gupta empire (Chandragupta II) — the "classical age" of Indian art, science and literature. The Western Roman Empire is declining (falls in 476).' },
  { key: '1000', label: '1000 CE', note: 'The Chola empire under Rajaraja I dominates south India and the seas; Song dynasty in China.' },
  { key: '1279', label: '1279', note: 'The Mongol empire is the largest land empire in history; the Delhi Sultanate rules north India.' },
  { key: '1500', label: '1500', note: 'Vijayanagara empire in the south; Vasco da Gama has just reached Calicut (1498) — the Age of Exploration begins.' },
  { key: '1600', label: '1600', note: 'The Mughal empire under Akbar. The English East India Company is founded (1600).' },
  { key: '1700', label: '1700', note: 'The Mughal empire near its largest extent under Aurangzeb; Marathas rising in the Deccan.' },
  { key: '1783', label: '1783', note: 'The USA becomes independent; the French Revolution follows in 1789. In India, the East India Company controls Bengal.' },
  { key: '1800', label: '1800', note: 'The East India Company expands across India after defeating Tipu Sultan (1799); Napoleon dominates Europe.' },
  { key: '1871', label: '1871', note: 'Germany and Italy are unified — the age of nationalism in Europe. India is under direct British Crown rule after 1858.' },
  { key: '1914', label: '1914', note: 'World War I begins. European empires control most of Africa and Asia; India is part of the British Empire.' },
  { key: '1938', label: '1938', note: 'Nazi Germany expands; World War II begins in 1939. The Indian national movement is at its height.' },
  { key: '1945', label: '1945', note: 'World War II ends and the United Nations is founded. India becomes independent two years later (1947).' },
  { key: '1960', label: '1960', note: 'Cold War between the USA and USSR; India leads the Non-Aligned Movement; many African countries win independence (1960).' },
  { key: '2010', label: '2010', note: 'Present-day countries (approximate borders).' },
]

const W = 1000
const H = 500
const VIEWS = { World: [0, 0, W, H], Asia: [560, 60, 330, 190], 'South Asia': [670, 130, 140, 90], Europe: [460, 40, 200, 120] }
const project = ([lon, lat]) => [((lon + 180) / 360) * W, ((90 - lat) / 180) * H]
function ringPath(ring) {
  return ring.map((pt, i) => { const [x, y] = project(pt); return `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}` }).join('') + 'Z'
}
function geomPath(g) {
  if (!g) return ''
  if (g.type === 'Polygon') return g.coordinates.map(ringPath).join('')
  if (g.type === 'MultiPolygon') return g.coordinates.map((poly) => poly.map(ringPath).join('')).join('')
  return ''
}
function colorFor(name) {
  if (!name) return '#1e293b'
  let h = 0
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) % 360
  return `hsl(${h} 55% 45%)`
}

const cache = new Map()

export default function MapPage() {
  const [params, setParams] = useSearchParams()
  const startIdx = Math.max(0, ERAS.findIndex((e) => e.key === params.get('year')))
  const [idx, setIdx] = useState(startIdx === -1 ? 0 : startIdx)
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [hover, setHover] = useState(null)
  const [picked, setPicked] = useState(null)
  const [view, setView] = useState('World')
  const era = ERAS[idx]

  useEffect(() => {
    let alive = true
    setError('')
    setPicked(null)
    const load = cache.get(era.key) || fetch(DATA_URL(era.key)).then((r) => { if (!r.ok) throw new Error(r.status); return r.json() })
    cache.set(era.key, load)
    setData(null)
    load.then((d) => alive && setData(d)).catch(() => { cache.delete(era.key); alive && setError('Map data could not be loaded (needs internet). Try again.') })
    setParams({ year: era.key }, { replace: true })
    return () => { alive = false }
  }, [era.key]) // eslint-disable-line react-hooks/exhaustive-deps

  const shapes = useMemo(() => (data?.features || []).map((f, i) => ({
    i, name: f.properties?.NAME || '', ruler: f.properties?.SUBJECTO || '', d: geomPath(f.geometry),
  })).filter((s) => s.d), [data])

  const graticule = useMemo(() => {
    const lines = []
    for (let lon = -180; lon <= 180; lon += 30) { const [x] = project([lon, 0]); lines.push(`M${x} 0L${x} ${H}`) }
    for (let lat = -60; lat <= 60; lat += 30) { const [, y] = project([0, lat]); lines.push(`M0 ${y}L${W} ${y}`) }
    return lines.join('')
  }, [])

  return (
    <div className="page">
      <p className="eyebrow">Time Map · History · Geography · Civics</p>
      <h1>How the world looked in <span className="grad">{era.label}</span></h1>

      <div className="card timeline">
        <label htmlFor="era" className="sr-only">Choose era</label>
        <input id="era" type="range" min={0} max={ERAS.length - 1} value={idx} onChange={(e) => setIdx(Number(e.target.value))} />
        <div className="era-ticks">
          {ERAS.map((e, i) => (
            <button key={e.key} className={i === idx ? 'active' : ''} onClick={() => setIdx(i)}>{e.label}</button>
          ))}
        </div>
      </div>

      <div className="map-layout">
        <div className="card map-card">
          <div className="row-between">
            <div className="seg">
              {Object.keys(VIEWS).map((v) => <button key={v} className={view === v ? 'active' : ''} onClick={() => setView(v)}>{v}</button>)}
            </div>
            <span className="muted small">{hover ? `${hover.name}${hover.ruler && hover.ruler !== hover.name ? ` (${hover.ruler})` : ''}` : 'Hover or tap a region'}</span>
          </div>
          {error && <div className="alert alert-error">{error}</div>}
          <svg className="world-map" viewBox={VIEWS[view].join(' ')} role="img" aria-label={`World map in ${era.label}`}>
            <rect x="0" y="0" width={W} height={H} className="ocean" />
            <path d={graticule} className="graticule" />
            {!data && !error && <text x={W / 2} y={H / 2} textAnchor="middle" className="map-loading">Loading map…</text>}
            {shapes.map((s) => (
              <path key={s.i} d={s.d} fill={colorFor(s.name)} className={`region ${picked?.i === s.i ? 'picked' : ''}`}
                onMouseEnter={() => setHover(s)} onMouseLeave={() => setHover(null)} onClick={() => setPicked(s)}>
                <title>{s.name || 'Unnamed / uninhabited'}</title>
              </path>
            ))}
          </svg>
          <p className="muted small">
            Borders are approximate, especially in ancient times. Data: historical-basemaps by A. Ourednik (GPL-3.0), loaded from GitHub.
          </p>
        </div>
        <aside className="stack">
          <div className="card">
            <h3>What was happening</h3>
            <p>{era.note}</p>
          </div>
          <div className="card">
            <h3>Selected region</h3>
            {picked ? (
              <>
                <p><strong>{picked.name || 'Unnamed / uninhabited'}</strong></p>
                {picked.ruler && picked.ruler !== picked.name && <p className="muted small">Part of / ruled by: {picked.ruler}</p>}
              </>
            ) : <p className="muted">Tap a region on the map.</p>}
          </div>
          <div className="card">
            <h3>Try this</h3>
            <ol className="try-list">
              <li>Move from 1600 to 1800 and watch the Mughal empire shrink as the Company grows.</li>
              <li>Compare 1914 and 1960 — how many new countries appear in Africa and Asia?</li>
              <li>Find the largest empire in 1279.</li>
            </ol>
          </div>
        </aside>
      </div>
    </div>
  )
}
