// electrolysis.js — Electrolysis (Class 10 Science, Class 12 Electrochemistry).
// Two modes (slider "Electrolyte"):
//   0 = acidified WATER with inert electrodes:  cathode (−): 2H⁺ + 2e⁻ → H₂↑   anode (+): 2H₂O → O₂↑ + 4H⁺ + 4e⁻
//       hydrogen collects TWICE as fast as oxygen (2 : 1 by volume) — the Class 10 activity.
//   1 = COPPER SULPHATE with copper electrodes (electroplating / refining):
//       cathode: Cu²⁺ + 2e⁻ → Cu (copper coats it)   anode: Cu → Cu²⁺ + 2e⁻ (anode slowly dissolves)
// Physics/chemistry used:
//   current I = (V − E_min) / R,  R falls as the solution gets more concentrated (more ions)
//   Faraday's law: moles of electrons = I·t / F   (F = 96 485 C/mol)
//   H₂ = n_e/2 mol, O₂ = n_e/4 mol; volume at room temperature ≈ 24 L/mol; Cu deposited = n_e/2 × 63.5 g
// Time runs 60× faster than real life (1 s on screen = 1 minute in the lab) so you can see gas collect.
// FLOW: params {electrolyte, voltage, concentration} -> update(dt) moves ions + bubbles, adds up charge.
import * as THREE from 'three'
import { fmt, makeLabel } from './common.js'

const F = 96485
const TIME_SCALE = 60
const MOLAR_VOL = 24 // L/mol at room temperature

export default {
  create({ scene, camera, controls }, initial) {
    const root = new THREE.Group()
    scene.add(root)
    camera.position.set(0, 1, 14)
    controls.target.set(0, 0, 0)

    // ---- beaker + solution
    const beaker = new THREE.Mesh(new THREE.BoxGeometry(8, 5, 3), new THREE.MeshStandardMaterial({ color: 0xbfdbfe, transparent: true, opacity: 0.12, depthWrite: false }))
    beaker.position.y = -1.5
    root.add(beaker)
    const liquidMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.25, depthWrite: false })
    const liquid = new THREE.Mesh(new THREE.BoxGeometry(7.8, 4, 2.8), liquidMat)
    liquid.position.y = -2
    root.add(liquid)

    // ---- electrodes: cathode (−) on the left, anode (+) on the right
    const cathodeMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.7, roughness: 0.3 })
    const anodeMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.7, roughness: 0.3 })
    const cathode = new THREE.Mesh(new THREE.BoxGeometry(0.4, 4.6, 0.8), cathodeMat)
    cathode.position.set(-2.4, -1.4, 0)
    const anode = new THREE.Mesh(new THREE.BoxGeometry(0.4, 4.6, 0.8), anodeMat)
    anode.position.set(2.4, -1.4, 0)
    root.add(cathode, anode)
    const cL = makeLabel('Cathode (−)', { size: 0.4, color: '#93c5fd' }); cL.position.set(-2.4, -4.6, 1)
    const aL = makeLabel('Anode (+)', { size: 0.4, color: '#fca5a5' }); aL.position.set(2.4, -4.6, 1)
    root.add(cL, aL)
    // copper coating on the cathode (grows in CuSO₄ mode)
    const coat = new THREE.Mesh(new THREE.BoxGeometry(0.5, 3.6, 0.9), new THREE.MeshStandardMaterial({ color: 0xb45309, metalness: 0.8, roughness: 0.25 }))
    coat.position.set(-2.4, -2, 0)
    root.add(coat)

    // ---- battery + wires on top
    const battery = new THREE.Mesh(new THREE.BoxGeometry(2, 0.8, 0.8), new THREE.MeshStandardMaterial({ color: 0x334155 }))
    battery.position.set(0, 3.6, 0)
    root.add(battery)
    const bL = makeLabel('battery', { size: 0.35 }); bL.position.set(0, 4.4, 0)
    root.add(bL)
    const wire = (pts) => root.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts.map(([x, y]) => new THREE.Vector3(x, y, 0))), new THREE.LineBasicMaterial({ color: 0xf59e0b })))
    wire([[-1, 3.6], [-2.4, 3.6], [-2.4, 0.9]])
    wire([[1, 3.6], [2.4, 3.6], [2.4, 0.9]])

    // ---- inverted test tubes over the electrodes; gas column grows inside
    const tubeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.15, depthWrite: false })
    const tubeH = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 3.2, 20, 1, true), tubeMat)
    const tubeO = tubeH.clone()
    tubeH.position.set(-2.4, -1.0, 0); tubeO.position.set(2.4, -1.0, 0)
    root.add(tubeH, tubeO)
    const gasH = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 1, 20), new THREE.MeshStandardMaterial({ color: 0xf1f5f9, transparent: true, opacity: 0.5 }))
    const gasO = gasH.clone()
    gasO.material = gasH.material.clone()
    root.add(gasH, gasO)
    const hLabel = makeLabel('H₂', { size: 0.45, color: '#e0f2fe' }); hLabel.position.set(-2.4, 1.0, 1)
    const oLabel = makeLabel('O₂', { size: 0.45, color: '#fee2e2' }); oLabel.position.set(2.4, 1.0, 1)
    root.add(hLabel, oLabel)

    // ---- ions moving in the solution + bubbles rising from the electrodes
    const ions = []
    for (let i = 0; i < 36; i++) {
      const pos = i % 2 === 0 // half positive, half negative
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), new THREE.MeshBasicMaterial({ color: pos ? 0xf87171 : 0x60a5fa }))
      m.position.set((Math.random() - 0.5) * 4.2, -3.8 + Math.random() * 3.4, (Math.random() - 0.5) * 2)
      root.add(m)
      ions.push({ m, pos })
    }
    const bubbles = []
    const bubbleGeo = new THREE.SphereGeometry(0.14, 8, 6)
    const bubbleMat = new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.8 })

    let p, charge, mode, current
    function build(params) {
      p = { ...params }
      charge = 0 // coulombs passed (lab time)
      mode = Math.round(p.electrolyte)
      bubbles.forEach((b) => root.remove(b.m))
      bubbles.length = 0
      const cu = mode === 1
      liquidMat.color.set(cu ? 0x2563eb : 0x38bdf8)
      liquidMat.opacity = cu ? 0.15 + 0.2 * Math.min(1, p.concentration / 2) : 0.22
      cathodeMat.color.set(cu ? 0xb45309 : 0x94a3b8)
      anodeMat.color.set(cu ? 0xb45309 : 0x94a3b8)
      ;[tubeH, tubeO, gasH, gasO, hLabel, oLabel].forEach((o) => { o.visible = !cu })
      coat.visible = cu
      ions.forEach((ion) => ion.m.material.color.set(ion.pos ? (cu ? 0x60a5fa : 0xf87171) : (cu ? 0xfacc15 : 0x60a5fa)))
      anode.scale.set(1, 1, 1)
      coat.scale.set(0.001, 1, 1)
      // current: E_min = 1.23 V (water split; ~1.5 V needed in practice) or ~0 V for copper refining
      const eMin = cu ? 0.1 : 1.5
      const R = 6 / p.concentration // ohms — more ions, easier flow
      current = Math.max(0, (p.voltage - eMin) / R)
    }
    build(initial)

    const amounts = () => {
      const ne = charge / F // mol electrons
      return { ne, h2: (ne / 2) * MOLAR_VOL * 1000, o2: (ne / 4) * MOLAR_VOL * 1000, cu: (ne / 2) * 63.5 }
    }

    return {
      update(dt) {
        charge += current * dt * TIME_SCALE
        const cu = mode === 1
        // ions drift: + ions to the cathode (−, left), − ions to the anode (+, right); jitter = thermal motion
        const drift = Math.min(2.5, current * 0.8)
        ions.forEach((ion) => {
          const dir = ion.pos ? -1 : 1
          ion.m.position.x += (dir * drift * 0.6 + (Math.random() - 0.5) * 1.2) * dt
          ion.m.position.y += (Math.random() - 0.5) * 0.8 * dt
          if (ion.m.position.x < -2.1 || ion.m.position.x > 2.1) {
            // reached an electrode: discharged; a new ion enters from the opposite side (concentration stays)
            ion.m.position.x = dir < 0 ? 2.0 : -2.0
            ion.m.position.y = -3.8 + Math.random() * 3.4
          }
          ion.m.position.y = Math.min(-0.3, Math.max(-3.9, ion.m.position.y))
        })
        if (!cu) {
          // bubbles: hydrogen at the cathode twice as often as oxygen at the anode
          const rate = 2 + current * 8
          const spawn = (x) => {
            const m = new THREE.Mesh(bubbleGeo, bubbleMat)
            m.position.set(x + (Math.random() - 0.5) * 0.5, -3.5 + Math.random() * 2.5, (Math.random() - 0.5) * 0.6)
            root.add(m)
            bubbles.push({ m })
          }
          if (Math.random() < rate * dt) spawn(-2.4)
          if (Math.random() < rate * dt) spawn(-2.4)
          if (Math.random() < rate * dt) spawn(2.4)
          for (let i = bubbles.length - 1; i >= 0; i--) {
            const b = bubbles[i]
            b.m.position.y += dt * 2
            if (b.m.position.y > -0.2) { root.remove(b.m); bubbles.splice(i, 1) }
          }
          // gas columns: height ∝ volume collected (tube holds ~25 mL on screen)
          const { h2, o2 } = amounts()
          const hH = Math.min(3, (h2 / 25) * 3)
          const hO = Math.min(3, (o2 / 25) * 3)
          gasH.scale.y = Math.max(0.001, hH)
          gasH.position.set(-2.4, 0.6 - hH / 2, 0)
          gasO.scale.y = Math.max(0.001, hO)
          gasO.position.set(2.4, 0.6 - hO / 2, 0)
          if (h2 > 25) build(p) // tube full → start again
        } else {
          const { cu: grams } = amounts()
          const k = Math.min(1, grams / 1.5)
          coat.scale.x = Math.max(0.001, k)
          anode.scale.x = Math.max(0.3, 1 - k * 0.6)
          if (grams > 1.5) build(p)
        }
      },
      setParams: build,
      reset() { build(p) },
      readouts() {
        const cu = mode === 1
        const { h2, o2, cu: grams } = amounts()
        const minutes = charge / Math.max(current, 1e-9) / 60
        const rows = [
          ['Current I', `${fmt(current, 2)} A`],
          ['Lab time', current > 0 ? `${fmt(minutes, 1)} min` : '—'],
          ['Charge passed Q = I·t', `${fmt(charge, 0)} C`],
        ]
        if (current === 0) rows.push(['Why nothing happens', cu ? 'Voltage too low.' : 'Below ~1.5 V the water cannot be split (decomposition voltage).'])
        if (!cu) {
          rows.push(['H₂ at cathode (−)', `${fmt(h2, 1)} mL`], ['O₂ at anode (+)', `${fmt(o2, 1)} mL`], ['Ratio H₂ : O₂', '2 : 1 (by volume)'])
          rows.push(['Cathode reaction', '2H⁺ + 2e⁻ → H₂'])
        } else {
          rows.push(['Copper deposited', `${fmt(grams, 3)} g`], ['Cathode reaction', 'Cu²⁺ + 2e⁻ → Cu'], ['Anode reaction', 'Cu → Cu²⁺ + 2e⁻ (anode wears away)'])
        }
        return rows
      },
      legend: [['#f87171', 'positive ions → cathode'], ['#60a5fa', 'negative ions → anode'], ['#ffffff', 'gas bubbles'], ['#b45309', 'copper']],
    }
  },
}
