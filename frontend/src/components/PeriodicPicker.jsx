// PeriodicPicker.jsx — a clickable periodic table for the reaction lab.
// HOW: first tap picks element A, second tap picks element B (then it alternates).
// Elements are placed by their real period (row) and group (column), so students learn the
// table's shape while playing. Only the ~25 school elements chem.js knows are clickable.
// FLOW: onPick({element_a, element_b}) -> SimLab updates params -> reaction.js rebuilds the scene.
import { useState } from 'react'
import { ELEMENTS } from '../sims/chem.js'

const KIND_LABEL = {
  alkali: 'Alkali metal', alkaline: 'Alkaline earth', metal: 'Metal', metalloid: 'Metalloid',
  nonmetal: 'Non-metal', halogen: 'Halogen', noble: 'Noble gas',
}

export default function PeriodicPicker({ a, b, onPick }) {
  const [next, setNext] = useState('a') // which slot the next tap fills
  const pick = (z) => {
    if (next === 'a') onPick({ element_a: z, element_b: b })
    else onPick({ element_a: a, element_b: z })
    setNext(next === 'a' ? 'b' : 'a')
  }
  // Quick famous pairs for the demo
  const famous = [[11, 17, 'Na + Cl'], [12, 8, 'Mg + O'], [1, 8, 'H + O'], [7, 1, 'N + H'], [6, 8, 'C + O'], [26, 16, 'Fe + S'], [18, 11, 'Ar + Na']]

  return (
    <div className="ptable-wrap card">
      <div className="ptable-head">
        <h4>Periodic table</h4>
        <span className="muted small">Tap to choose <b className={next === 'a' ? 'pt-now' : ''}>element 1</b> then <b className={next === 'b' ? 'pt-now' : ''}>element 2</b></span>
      </div>
      <div className="ptable" role="grid" aria-label="Periodic table">
        {ELEMENTS.map((e) => {
          const sel = e.z === a ? 'pt-a' : e.z === b ? 'pt-b' : ''
          return (
            <button
              key={e.z}
              className={`pt-cell pt-${e.kind} ${sel}`}
              style={{ gridRow: e.period, gridColumn: e.group }}
              onClick={() => pick(e.z)}
              title={`${e.name} (${e.z}) — ${KIND_LABEL[e.kind]}, valency ${e.valency}`}
              aria-pressed={Boolean(sel)}
            >
              <small>{e.z}</small>
              <b>{e.sym}</b>
            </button>
          )
        })}
      </div>
      <div className="pt-legend">
        {Object.entries(KIND_LABEL).map(([k, l]) => <span key={k}><i className={`pt-${k}`} />{l}</span>)}
      </div>
      <div className="row pt-famous">
        <span className="muted small">Try:</span>
        {famous.map(([x, y, l]) => (
          <button key={l} className="btn btn-ghost btn-small" onClick={() => { onPick({ element_a: x, element_b: y }); setNext('a') }}>{l}</button>
        ))}
      </div>
    </div>
  )
}
