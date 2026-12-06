// transformer.js — Electromagnetic induction: the transformer (Class 10 & 12 Physics).
// Two coils on one soft-iron core. AC in the primary makes a CHANGING magnetic flux in the core;
// that changing flux induces an emf in the secondary (mutual induction). For an ideal transformer
//   Vs / Vp = Ns / Np      and      Is / Ip = Np / Ns      (power in = power out)
// What the student SEES: the number of coil turns on each side, glowing "flux" dots flowing
// round the core and reversing direction every half-cycle (that is why DC doesn't work),
// and a bulb on the secondary that glows with the output power. A label says step-up / step-down.
// FLOW: params {primary_turns, secondary_turns, input_voltage, load} -> build() draws coils,
//       update(dt) animates the AC flux, readouts() gives Vs, Is, Ip, power.
import * as THREE from 'three'
import { fmt, makeLabel } from './common.js'

const CORE_W = 7 // outer size of the square core (scene units)
const CORE_H = 5
const BAR = 0.8 // thickness of the core limbs
const FREQ = 1 // visual AC frequency (real mains is 50 Hz — far too fast to watch)

// A helix of `loops` turns around a vertical limb at x, from y0 to y1.
function coilGeometry(x, y0, y1, loops, r) {
  const pts = []
  const steps = loops * 24
  for (let i = 0; i <= steps; i++) {
    const a = (i / 24) * Math.PI * 2
    pts.push(new THREE.Vector3(x + Math.cos(a) * r, y0 + ((y1 - y0) * i) / steps, Math.sin(a) * r))
  }
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), steps, 0.05, 6, false)
}

export default {
  create({ scene, camera, controls }, initial) {
    const root = new THREE.Group()
    scene.add(root)
    camera.position.set(0, 1.5, 15)
    controls.target.set(0, 0, 0)

    // ---- Soft-iron core: a rectangle made of 4 bars (laminated core, grey)
    const coreMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.6, roughness: 0.45 })
    const bar = (w, h, x, y) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, BAR), coreMat)
      m.position.set(x, y, 0)
      root.add(m)
    }
    bar(CORE_W, BAR, 0, CORE_H / 2 - BAR / 2)
    bar(CORE_W, BAR, 0, -CORE_H / 2 + BAR / 2)
    bar(BAR, CORE_H, -CORE_W / 2 + BAR / 2, 0)
    bar(BAR, CORE_H, CORE_W / 2 - BAR / 2, 0)
    const coreLabel = makeLabel('soft-iron core', { size: 0.38, color: '#cbd5e1' })
    coreLabel.position.set(0, CORE_H / 2 + 0.5, 0)
    root.add(coreLabel)

    // ---- Flux dots travelling round the core (direction flips with the AC)
    const loopLen = 2 * (CORE_W - BAR) + 2 * (CORE_H - BAR)
    const fluxDots = []
    for (let i = 0; i < 28; i++) {
      const d = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true }))
      d.position.z = BAR / 2 + 0.05
      fluxDots.push({ mesh: d, s: (i / 28) * loopLen })
      root.add(d)
    }
    // point at distance s along the centre-line of the core
    const corePoint = (s) => {
      const w = CORE_W - BAR
      const h = CORE_H - BAR
      let d = ((s % loopLen) + loopLen) % loopLen
      if (d < w) return [-w / 2 + d, h / 2]
      d -= w
      if (d < h) return [w / 2, h / 2 - d]
      d -= h
      if (d < w) return [w / 2 - d, -h / 2]
      d -= w
      return [-w / 2, -h / 2 + d]
    }

    // ---- Coils + bulb are rebuilt when the turns change
    let coils = new THREE.Group()
    root.add(coils)
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.45, 24, 16), new THREE.MeshStandardMaterial({ color: 0xfef9c3, emissive: 0xfacc15, emissiveIntensity: 0 }))
    bulb.position.set(CORE_W / 2 + 2.6, 0, 0)
    root.add(bulb)
    const source = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 1.2, 24), new THREE.MeshStandardMaterial({ color: 0x334155 }))
    source.position.set(-CORE_W / 2 - 2.6, 0, 0)
    root.add(source)
    const srcLabel = makeLabel('AC in', { size: 0.4 })
    srcLabel.position.set(-CORE_W / 2 - 2.6, 1.1, 0)
    root.add(srcLabel)

    let p, t, kindLabel, vsLabel, vpLabel
    function build(params) {
      p = { ...params }
      t = 0
      coils.traverse((o) => { o.geometry?.dispose?.(); o.material?.map?.dispose?.(); o.material?.dispose?.() })
      root.remove(coils)
      coils = new THREE.Group()
      root.add(coils)
      // visual loops: proportional to real turns but kept between 3 and 30 so it stays readable
      const maxT = Math.max(p.primary_turns, p.secondary_turns)
      const vis = (n) => Math.max(3, Math.round((n / maxT) * 30))
      const xL = -CORE_W / 2 + BAR / 2
      const xR = CORE_W / 2 - BAR / 2
      const prim = new THREE.Mesh(coilGeometry(xL, -1.4, 1.4, vis(p.primary_turns), BAR * 0.8), new THREE.MeshStandardMaterial({ color: 0xef4444, metalness: 0.5 }))
      const sec = new THREE.Mesh(coilGeometry(xR, -1.4, 1.4, vis(p.secondary_turns), BAR * 0.8), new THREE.MeshStandardMaterial({ color: 0x22c55e, metalness: 0.5 }))
      coils.add(prim, sec)
      // wires to the AC source and to the bulb
      const wire = (pts) => coils.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts.map(([x, y]) => new THREE.Vector3(x, y, 0))), new THREE.LineBasicMaterial({ color: 0xf59e0b })))
      wire([[xL, 1.4], [-CORE_W / 2 - 2.6, 1.4], [-CORE_W / 2 - 2.6, 0.6]])
      wire([[xL, -1.4], [-CORE_W / 2 - 2.6, -1.4], [-CORE_W / 2 - 2.6, -0.6]])
      wire([[xR, 1.4], [CORE_W / 2 + 2.6, 1.4], [CORE_W / 2 + 2.6, 0.45]])
      wire([[xR, -1.4], [CORE_W / 2 + 2.6, -1.4], [CORE_W / 2 + 2.6, -0.45]])
      const vs = p.input_voltage * (p.secondary_turns / p.primary_turns)
      const kind = p.secondary_turns > p.primary_turns ? 'STEP-UP' : p.secondary_turns < p.primary_turns ? 'STEP-DOWN' : '1 : 1 (isolation)'
      kindLabel = makeLabel(`${kind} transformer`, { size: 0.6, color: kind === 'STEP-UP' ? '#fca5a5' : '#86efac' })
      kindLabel.position.set(0, -CORE_H / 2 - 0.9, 0)
      vpLabel = makeLabel(`Np = ${p.primary_turns} · Vp = ${fmt(p.input_voltage, 0)} V`, { size: 0.38, color: '#fca5a5' })
      vpLabel.position.set(-CORE_W / 2 + 0.4, -CORE_H / 2 - 1.8, 0)
      vsLabel = makeLabel(`Ns = ${p.secondary_turns} · Vs = ${fmt(vs, 1)} V`, { size: 0.38, color: '#86efac' })
      vsLabel.position.set(CORE_W / 2 - 0.4, -CORE_H / 2 - 1.8, 0)
      coils.add(kindLabel, vpLabel, vsLabel)
    }
    build(initial)

    const outputs = () => {
      const vs = p.input_voltage * (p.secondary_turns / p.primary_turns)
      const is = vs / p.load
      const ip = is * (p.secondary_turns / p.primary_turns) // ideal: Vp·Ip = Vs·Is
      return { vs, is, ip, power: vs * is }
    }

    return {
      update(dt) {
        t += dt
        const phase = Math.sin(2 * Math.PI * FREQ * t) // AC: +1 → 0 → −1 → 0 …
        // Flux follows the primary current: dots move one way, slow down, stop, reverse.
        fluxDots.forEach((f) => {
          f.s += phase * dt * 3
          const [x, y] = corePoint(f.s)
          f.mesh.position.x = x
          f.mesh.position.y = y
          f.mesh.material.opacity = 0.25 + 0.75 * Math.abs(phase)
        })
        // bulb brightness ∝ instantaneous power (∝ sin²) scaled by the average output power
        const { power } = outputs()
        bulb.material.emissiveIntensity = Math.min(3, (power / 60) * 2.5) * phase * phase
      },
      setParams: build,
      reset() { build(p) },
      readouts() {
        const { vs, is, ip, power } = outputs()
        return [
          ['Turns ratio Ns/Np', fmt(p.secondary_turns / p.primary_turns, 2)],
          ['Output voltage Vs = Vp·Ns/Np', `${fmt(vs, 1)} V`],
          ['Secondary current Is = Vs/R', `${fmt(is, 2)} A`],
          ['Primary current Ip (ideal)', `${fmt(ip, 2)} A`],
          ['Power in = power out', `${fmt(power, 1)} W`],
          ['Type', p.secondary_turns > p.primary_turns ? 'Step-up (voltage ↑, current ↓)' : p.secondary_turns < p.primary_turns ? 'Step-down (voltage ↓, current ↑)' : 'Same voltage'],
        ]
      },
      legend: [['#ef4444', 'primary coil'], ['#22c55e', 'secondary coil'], ['#22d3ee', 'changing magnetic flux'], ['#64748b', 'iron core']],
    }
  },
}
