// ph.js — Acids, bases and the pH scale: a beaker whose liquid takes the colour of the chosen
// indicator (litmus, universal indicator, phenolphthalein, turmeric), with the 0–14 pH ladder beside it.
// VISUAL MEMORY: "Acid = Red litmus (A–R), Base = Blue litmus (B–B)"; "turmeric turns RED in soap (base)".
// Topics: Acids, Bases and Neutral Substances (7), Acids, Bases and Salts (10), Equilibrium (11).
import * as THREE from 'three'
import { fmt } from './common.js'
import { clear, flat, label, mat } from './kit.js'

const INDICATORS = ['Litmus', 'Universal indicator', 'Phenolphthalein', 'Turmeric']
const EXAMPLES = [[0, 'battery acid'], [2, 'lemon juice'], [3, 'vinegar'], [5.5, 'tea / curd'], [7, 'pure water'], [8.3, 'baking soda'], [10, 'soap'], [12, 'lime water'], [14, 'drain cleaner']]

// Universal indicator colour for a pH (red → orange → yellow → green → blue → violet)
function universal(ph) {
  const stops = [[0, [0.85, 0.1, 0.1]], [3, [0.95, 0.45, 0.1]], [5, [0.95, 0.85, 0.15]], [7, [0.2, 0.7, 0.25]], [9, [0.15, 0.45, 0.85]], [11, [0.3, 0.2, 0.75]], [14, [0.45, 0.1, 0.55]]]
  for (let i = 1; i < stops.length; i++) {
    if (ph <= stops[i][0]) {
      const [p0, c0] = stops[i - 1], [p1, c1] = stops[i], t = (ph - p0) / (p1 - p0)
      return new THREE.Color(...c0.map((v, k) => v + (c1[k] - v) * t))
    }
  }
  return new THREE.Color(0.45, 0.1, 0.55)
}

function liquidColour(ph, ind) {
  if (ind === 0) return new THREE.Color(ph < 6.5 ? 0xdc2626 : ph > 7.5 ? 0x2563eb : 0x9d7bd8)     // litmus: red / blue / purple
  if (ind === 1) return universal(ph)
  if (ind === 2) return new THREE.Color(ph >= 8.2 ? 0xec4899 : 0xe5e7eb)                          // pink only in base
  return new THREE.Color(ph >= 8 ? 0xb91c1c : 0xeab308)                                            // turmeric: yellow → red in base
}

export default {
  create({ scene, camera, controls }, initial) {
    const root = new THREE.Group()
    scene.add(root)
    camera.position.set(2, 3, 16)
    controls.target.set(2, 0, 0)
    let p, liquid, marker, bubbles = []

    function build(params) {
      p = { ...params }
      clear(root)
      bubbles = []
      const ind = Math.round(p.indicator)
      // beaker (transparent glass) + liquid
      const glass = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2, 4.5, 40, 1, true), mat(0xffffff, { transparent: true, opacity: 0.18, side: THREE.DoubleSide }))
      // unlit (flat) material so the indicator colour looks exactly like the textbook colour
      liquid = new THREE.Mesh(new THREE.CylinderGeometry(2.05, 1.95, 3, 40), flat(liquidColour(p.ph, ind), { transparent: true, opacity: 0.92 }))
      liquid.position.y = -0.7
      root.add(glass, liquid, label(INDICATORS[ind], 0, 3.2, 0, { size: 0.5 }))
      for (let i = 0; i < 14; i++) {
        const b = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), flat(0xffffff, { transparent: true, opacity: 0.6 }))
        b.position.set((Math.random() - 0.5) * 3, -2 + Math.random() * 3, (Math.random() - 0.5) * 3)
        bubbles.push(b); root.add(b)
      }
      // pH ladder 0..14 (universal colours) with an arrow at the current pH
      for (let i = 0; i <= 14; i++) {
        const step = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.42, 0.5), flat(universal(i)))
        step.position.set(5.5, -3 + i * 0.45, 0)
        root.add(step)
        if (i % 2 === 0) root.add(label(String(i), 4.5, -3 + i * 0.45, 0, { size: 0.32, bg: null }))
      }
      marker = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.7, 12), flat(0xffffff))
      marker.rotation.z = Math.PI / 2
      marker.position.set(6.6, -3 + p.ph * 0.45, 0)
      root.add(marker, label('ACID', 7.4, -2.4, 0, { size: 0.35, color: '#fca5a5' }), label('NEUTRAL', 7.6, 0.15, 0, { size: 0.35, color: '#86efac' }), label('BASE', 7.4, 2.9, 0, { size: 0.35, color: '#93c5fd' }))
    }
    build(initial)

    return {
      update(dt) {
        bubbles.forEach((b) => { b.position.y += dt * 0.6; if (b.position.y > 0.7) b.position.y = -2.1 })
      },
      setParams: build,
      reset() { build(p) },
      readouts() {
        const kind = p.ph < 6.5 ? 'ACIDIC' : p.ph > 7.5 ? 'BASIC (alkaline)' : 'NEUTRAL'
        const near = EXAMPLES.reduce((b, e) => (Math.abs(e[0] - p.ph) < Math.abs(b[0] - p.ph) ? e : b))
        return [
          ['pH', fmt(p.ph, 1)], ['Nature', kind],
          ['Like', near[1]],
          ['[H⁺] = 10^(−pH)', `${(10 ** -p.ph).toExponential(1)} mol/L`],
          ['Memory trick', 'Acid → Red litmus, Base → Blue litmus'],
        ]
      },
      legend: [['#dc2626', 'acid side'], ['#22c55e', 'neutral (7)'], ['#2563eb', 'base side']],
    }
  },
}
