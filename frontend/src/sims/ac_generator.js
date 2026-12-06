// ac_generator.js — Electromagnetic induction: AC generator (Class 10 & 12 Physics).
// A rectangular coil spins between the N and S poles of a magnet. The magnetic flux through it
// changes as Φ = N·B·A·cos(ωt), so Faraday's law gives an induced emf  e = N·B·A·ω·sin(ωt).
// What the student SEES:
//   - the coil turning, a bulb that glows with |e|, and a live e–t graph that draws a sine wave
//   - the emf is ZERO when the coil face is perpendicular to the field (max flux) and MAXIMUM
//     when the coil plane is parallel to the field (flux changing fastest) — the classic exam point.
// FLOW: params {turns, field, speed} -> update(dt) turns the coil and records e(t) for the graph.
import * as THREE from 'three'
import { fmt, makeLabel } from './common.js'

const AREA = 0.02 // m² — coil area (e.g. 20 cm × 10 cm), fixed so the numbers stay school-sized
const GRAPH_W = 9
const GRAPH_N = 180

export default {
  create({ scene, camera, controls }, initial) {
    const root = new THREE.Group()
    scene.add(root)
    camera.position.set(2, 3.5, 15)
    controls.target.set(0, 0.5, 0)

    // ---- Magnet poles: N (red) on the left, S (blue) on the right, field lines between them
    const poleGeo = new THREE.BoxGeometry(1.6, 3.2, 2.4)
    const north = new THREE.Mesh(poleGeo, new THREE.MeshStandardMaterial({ color: 0xdc2626 }))
    north.position.set(-3.6, 1.5, 0)
    const south = new THREE.Mesh(poleGeo, new THREE.MeshStandardMaterial({ color: 0x2563eb }))
    south.position.set(3.6, 1.5, 0)
    root.add(north, south)
    const nL = makeLabel('N', { size: 0.8 }); nL.position.set(-3.6, 3.6, 0)
    const sL = makeLabel('S', { size: 0.8 }); sL.position.set(3.6, 3.6, 0)
    root.add(nL, sL)
    // field lines (dashed arrows N → S)
    const fieldLines = []
    for (let i = 0; i < 5; i++) {
      for (let k = 0; k < 2; k++) {
        const y = 0.3 + i * 0.6
        const z = k ? 0.7 : -0.7
        const line = new THREE.Line(
          new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-2.8, y, z), new THREE.Vector3(2.8, y, z)]),
          new THREE.LineDashedMaterial({ color: 0x64748b, dashSize: 0.25, gapSize: 0.18, transparent: true, opacity: 0.7 }),
        )
        line.computeLineDistances()
        fieldLines.push(line)
        root.add(line)
      }
    }

    // ---- Coil: a rectangular loop that rotates about the vertical (y) axis
    const coil = new THREE.Group()
    coil.position.y = 1.5
    root.add(coil)
    const coilMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.6, roughness: 0.3, emissive: 0x3a2400 })
    const side = (w, h, x, y) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.12), coilMat)
      m.position.set(x, y, 0)
      coil.add(m)
    }
    side(3.6, 0.12, 0, 1.2); side(3.6, 0.12, 0, -1.2); side(0.12, 2.4, -1.8, 0); side(0.12, 2.4, 1.8, 0)
    // a faint face so students can see which way the coil faces
    const face = new THREE.Mesh(new THREE.PlaneGeometry(3.5, 2.3), new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.08, side: THREE.DoubleSide }))
    coil.add(face)
    // normal arrow (area vector) — when it points along the field, flux is maximum
    const normal = new THREE.ArrowHelper(new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 0, 0), 1.6, 0x22d3ee, 0.4, 0.25)
    coil.add(normal)
    // axle + slip rings + brushes (what makes it AC)
    const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 4.6, 10), new THREE.MeshStandardMaterial({ color: 0x94a3b8 }))
    axle.position.set(0, -0.2, 0)
    root.add(axle)
    for (let i = 0; i < 2; i++) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.07, 10, 24), new THREE.MeshStandardMaterial({ color: 0xb45309, metalness: 0.7 }))
      ring.rotation.x = Math.PI / 2
      ring.position.set(0, -1.2 - i * 0.45, 0)
      root.add(ring)
    }
    const ringLabel = makeLabel('slip rings', { size: 0.35, color: '#fbbf24' })
    ringLabel.position.set(1.3, -1.4, 0)
    root.add(ringLabel)

    // ---- Bulb connected to the brushes: brightness ∝ |emf|
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.45, 24, 16), new THREE.MeshStandardMaterial({ color: 0xfef9c3, emissive: 0xfacc15, emissiveIntensity: 0 }))
    bulb.position.set(-5.4, -1.6, 0)
    root.add(bulb)
    const wire = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-0.3, -1.2, 0), new THREE.Vector3(-5.4, -1.2, 0), new THREE.Vector3(-5.4, -1.6, 0)]),
      new THREE.LineBasicMaterial({ color: 0xf59e0b }),
    )
    root.add(wire)

    // ---- Live e–t graph under the machine
    const graph = new THREE.Group()
    graph.position.set(-GRAPH_W / 2, -3.6, 0)
    root.add(graph)
    graph.add(new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(GRAPH_W, 0, 0)]),
      new THREE.LineBasicMaterial({ color: 0x475569 }),
    ))
    const gLabel = makeLabel('emf e(t)', { size: 0.35, color: '#93c5fd' })
    gLabel.position.set(-0.8, 0.9, 0)
    graph.add(gLabel)
    const gPos = new Float32Array(GRAPH_N * 3)
    const gGeo = new THREE.BufferGeometry()
    gGeo.setAttribute('position', new THREE.BufferAttribute(gPos, 3))
    graph.add(new THREE.Line(gGeo, new THREE.LineBasicMaterial({ color: 0x60a5fa })))
    let samples = []

    let p, angle, emf, peak
    function build(params) {
      p = { ...params }
      angle = 0
      emf = 0
      samples = []
      peak = p.turns * p.field * AREA * 2 * Math.PI * p.speed
      fieldLines.forEach((l) => { l.material.opacity = 0.25 + 0.6 * (p.field / 1) })
    }
    build(initial)

    return {
      update(dt) {
        const omega = 2 * Math.PI * p.speed // rad/s (speed = rotations per second)
        angle += omega * dt
        coil.rotation.y = angle
        // Coil normal = (sin θ, 0, cos θ); the field points along x (N → S).
        // Flux linkage NΦ = N·B·A·sin θ  →  e = −d(NΦ)/dt = −N·B·A·ω·cos θ.
        // At θ = 0 the coil plane is PARALLEL to the field: flux 0, emf maximum (cutting fastest).
        emf = -peak * Math.cos(angle)
        bulb.material.emissiveIntensity = peak > 0 ? 2.2 * Math.abs(emf) / Math.max(peak, 1e-6) * Math.min(1, peak / 6) : 0
        // graph: keep the last GRAPH_N samples, newest on the right
        samples.push(emf)
        if (samples.length > GRAPH_N) samples.shift()
        const yScale = 1.4 / Math.max(6, peak)
        for (let i = 0; i < GRAPH_N; i++) {
          const v = samples[i - (GRAPH_N - samples.length)] ?? 0
          gPos[i * 3] = (i / (GRAPH_N - 1)) * GRAPH_W
          gPos[i * 3 + 1] = (i < GRAPH_N - samples.length ? 0 : v) * yScale
          gPos[i * 3 + 2] = 0
        }
        gGeo.attributes.position.needsUpdate = true
        gGeo.computeBoundingSphere()
      },
      setParams: build,
      reset() { build(p) },
      readouts() {
        const deg = ((angle * 180) / Math.PI) % 360
        const flux = p.turns * p.field * AREA * Math.sin(angle)
        return [
          ['Peak emf e₀ = NBAω', `${fmt(peak)} V`],
          ['emf now', `${fmt(emf)} V`],
          ['Flux linkage NΦ now', `${fmt(flux, 3)} Wb`],
          ['Coil angle', `${fmt(deg, 0)}°`],
          ['Frequency f', `${fmt(p.speed, 1)} Hz`],
          ['RMS emf = e₀/√2', `${fmt(peak / Math.SQRT2)} V`],
        ]
      },
      legend: [['#dc2626', 'North pole'], ['#2563eb', 'South pole'], ['#22d3ee', 'coil normal (area vector)'], ['#60a5fa', 'emf graph']],
    }
  },
}
