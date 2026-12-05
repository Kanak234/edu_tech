// MindMap.jsx — radial mind map drawn as SVG (root in the centre, branches around it,
// children fanned out around each branch).
// WHY our own SVG instead of a library: no heavy dependency, and AI text can never
// break the drawing (Mermaid-style syntax errors are impossible here).
// An "Outline" toggle shows the same tree as a list (easier on small phones).
import { useState } from 'react'

const COLORS = ['#7c5cff', '#22d3ee', '#f59e0b', '#10b981', '#f43f5e', '#60a5fa', '#a3e635', '#e879f9']
const short = (t, n = 26) => (t.length > n ? `${t.slice(0, n - 1)}…` : t)

export default function MindMap({ root, branches = [] }) {
  const [mode, setMode] = useState('map')
  if (!branches.length) return <p className="muted">No mind map was generated.</p>

  const n = branches.length
  const R1 = 185 // distance of branches from the centre
  const R2 = 330 // distance of children
  const arc = ((Math.PI * 2) / n) * 0.78 // angular room each branch gets for its children

  const nodes = branches.map((b, i) => {
    const a = (i / n) * Math.PI * 2 - Math.PI / 2
    const bx = Math.cos(a) * R1
    const by = Math.sin(a) * R1
    const m = b.children.length
    const kids = b.children.map((label, j) => {
      const ca = a + (m > 1 ? (j - (m - 1) / 2) * (arc / (m - 1 || 1)) * 0.9 : 0)
      return { label, x: Math.cos(ca) * R2, y: Math.sin(ca) * R2, cos: Math.cos(ca) }
    })
    return { ...b, x: bx, y: by, color: COLORS[i % COLORS.length], kids }
  })

  return (
    <div className="mindmap">
      <div className="row-end">
        <div className="seg">
          <button className={mode === 'map' ? 'active' : ''} onClick={() => setMode('map')}>Map</button>
          <button className={mode === 'outline' ? 'active' : ''} onClick={() => setMode('outline')}>Outline</button>
        </div>
      </div>

      {mode === 'map' ? (
        <svg viewBox="-520 -400 1040 800" className="mindmap-svg" role="img" aria-label={`Mind map of ${root}`}>
          {nodes.map((b, i) => (
            <g key={i}>
              {/* curved link centre -> branch */}
              <path d={`M0,0 Q${b.x * 0.5},${b.y * 0.1} ${b.x},${b.y}`} stroke={b.color} strokeWidth="3" fill="none" opacity="0.7" />
              {b.kids.map((k, j) => (
                <g key={j}>
                  <path d={`M${b.x},${b.y} Q${(b.x + k.x) / 2},${b.y} ${k.x},${k.y}`} stroke={b.color} strokeWidth="1.5" fill="none" opacity="0.5" />
                  <circle cx={k.x} cy={k.y} r="5" fill={b.color} />
                  <text
                    x={k.x + (k.cos > 0.2 ? 10 : k.cos < -0.2 ? -10 : 0)}
                    y={k.y + (Math.abs(k.cos) <= 0.2 ? (k.y > 0 ? 20 : -12) : 4)}
                    textAnchor={k.cos > 0.2 ? 'start' : k.cos < -0.2 ? 'end' : 'middle'}
                    className="mm-child"
                  >
                    <title>{k.label}</title>
                    {short(k.label)}
                  </text>
                </g>
              ))}
              <rect x={b.x - 78} y={b.y - 20} width="156" height="40" rx="20" fill={b.color} />
              <text x={b.x} y={b.y + 5} textAnchor="middle" className="mm-branch">
                <title>{b.label}</title>
                {short(b.label, 18)}
              </text>
            </g>
          ))}
          <circle r="70" className="mm-root-bg" />
          <foreignObject x="-66" y="-40" width="132" height="80">
            <div className="mm-root">{root}</div>
          </foreignObject>
        </svg>
      ) : (
        <ul className="outline">
          <li>
            <strong>{root}</strong>
            <ul>
              {nodes.map((b, i) => (
                <li key={i}>
                  <span style={{ color: b.color, fontWeight: 600 }}>{b.label}</span>
                  <ul>{b.children.map((c, j) => <li key={j}>{c}</li>)}</ul>
                </li>
              ))}
            </ul>
          </li>
        </ul>
      )}
    </div>
  )
}
