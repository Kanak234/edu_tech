// spring.js — Spring–mass oscillator: m·x'' = −k·x − c·x'  (Hooke's law + damping).
// The spring coil stretches/squeezes with the block; a live x(t) graph is drawn beneath it.
import * as THREE from 'three'
import { fmt } from './common.js'

function coilPoints(turns = 14, radius = 0.45) {
  // Helix of length 1 along +x; we scale it in x to stretch the spring.
  const pts = []
  const n = turns * 24
  for (let i = 0; i <= n; i++) {
    const a = (i / 24) * Math.PI * 2
    pts.push(new THREE.Vector3(i / n, Math.sin(a) * radius, Math.cos(a) * radius))
  }
  return pts
}

export default {
  create({ scene, camera, controls }, initial) {
    const root = new THREE.Group()
    scene.add(root)
    camera.position.set(0, 3, 16)
    controls.target.set(0, 0, 0)

    const wall = new THREE.Mesh(new THREE.BoxGeometry(0.4, 4, 3), new THREE.MeshStandardMaterial({ color: 0x475569 }))
    wall.position.x = -8
    const floor = new THREE.Mesh(new THREE.BoxGeometry(18, 0.2, 3), new THREE.MeshStandardMaterial({ color: 0x1e293b }))
    floor.position.set(0, -1.1, 0)
    root.add(wall, floor)
    const coil = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(coilPoints()),
      new THREE.LineBasicMaterial({ color: 0xa3e635 }),
    )
    coil.position.x = -7.8
    root.add(coil)
    const block = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0xf43f5e, roughness: 0.35 }))
    root.add(block)
    const eq = new THREE.Mesh(new THREE.BoxGeometry(0.05, 2.2, 0.05), new THREE.MeshBasicMaterial({ color: 0x64748b }))
    root.add(eq) // equilibrium marker

    // x(t) graph as a line under the floor
    const N = 300
    const graphPts = new Float32Array(N * 3)
    const graphGeo = new THREE.BufferGeometry()
    graphGeo.setAttribute('position', new THREE.BufferAttribute(graphPts, 3))
    const graph = new THREE.Line(graphGeo, new THREE.LineBasicMaterial({ color: 0x22d3ee }))
    graph.position.set(-8, -3.4, 0)
    root.add(graph)
    const history = []

    const REST = 0 // equilibrium x position of the block centre
    let p, x, v, size
    function build(params) {
      p = { ...params }
      size = 0.6 + Math.cbrt(p.mass) * 0.5 // heavier = bigger block
      block.scale.setScalar(size)
      block.position.y = -1 + size / 2
      eq.position.set(REST, 0, 0)
      x = 3 // start stretched by 3 units
      v = 0
      history.length = 0
    }
    build(initial)

    return {
      update(dt) {
        const steps = 10
        const h = dt / steps
        for (let i = 0; i < steps; i++) {
          const a = (-p.stiffness * x - p.damping * v) / p.mass
          v += a * h
          x += v * h
        }
        block.position.x = REST + x
        const len = block.position.x - size / 2 - coil.position.x
        coil.scale.x = Math.max(0.3, len)
        history.push(x)
        if (history.length > N) history.shift()
        for (let i = 0; i < N; i++) {
          const val = history[i] ?? 0
          graphPts.set([(i / N) * 16, (val / 3) * 1.2, 0], i * 3)
        }
        graphGeo.attributes.position.needsUpdate = true
        graphGeo.setDrawRange(0, history.length)
      },
      setParams: build,
      reset() { build(p) },
      readouts() {
        const w = Math.sqrt(p.stiffness / p.mass)
        return [
          ['ω = √(k/m)', `${fmt(w)} rad/s`],
          ['Period T = 2π√(m/k)', `${fmt((2 * Math.PI) / w)} s`],
          ['Displacement x', `${fmt(x)}`],
          ['Spring force F = −kx', `${fmt(-p.stiffness * x, 1)} N`],
        ]
      },
      legend: [['#22d3ee', 'x(t) graph'], ['#64748b', 'equilibrium']],
    }
  },
}
