// gas.js — Kinetic theory of gases (Class 9 states of matter, Class 11 gas laws).
// Molecules move with speed ∝ √T and bounce off the walls. We MEASURE pressure from the momentum
// they give to the walls (like a real pressure gauge) and compare it with the ideal-gas value
// P ∝ N·T / V. Push the piston down (smaller V) → more hits → more pressure (Boyle's law).
import * as THREE from 'three'
import { fmt, mulberry32 } from './common.js'

const BOX = 8 // width/depth of the box
const H_MAX = 8

export default {
  create({ scene, camera, controls }, initial) {
    const root = new THREE.Group()
    scene.add(root)
    camera.position.set(9, 7, 14)
    controls.target.set(0, 3.5, 0)

    const box = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(BOX, H_MAX, BOX)),
      new THREE.LineBasicMaterial({ color: 0x64748b }),
    )
    box.position.y = H_MAX / 2
    const piston = new THREE.Mesh(
      new THREE.BoxGeometry(BOX, 0.3, BOX),
      new THREE.MeshStandardMaterial({ color: 0x475569, transparent: true, opacity: 0.85 }),
    )
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 6, 12), new THREE.MeshStandardMaterial({ color: 0x94a3b8 }))
    root.add(box, piston, rod)

    const geo = new THREE.SphereGeometry(0.16, 12, 8)
    let mols = []
    let p, height, hits, clock, measured
    const rand = mulberry32(11)

    function speedFor(T) { return Math.sqrt(T / 300) * 4 } // 4 units/s at 300 K

    function build(params) {
      const prev = p
      p = { ...params }
      height = H_MAX * p.volume
      piston.position.y = height + 0.15
      rod.position.y = height + 3.3
      const n = Math.round(p.particles)
      // Add/remove molecules to match N
      while (mols.length < n) {
        const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0x22d3ee }))
        const dir = new THREE.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).normalize()
        m.position.set((rand() - 0.5) * (BOX - 0.4), 0.2 + rand() * (height - 0.4), (rand() - 0.5) * (BOX - 0.4))
        root.add(m)
        mols.push({ m, v: dir.multiplyScalar(speedFor(p.temperature)) })
      }
      while (mols.length > n) {
        const { m } = mols.pop()
        root.remove(m)
        m.material.dispose()
      }
      // New temperature → rescale every speed (kinetic energy ∝ T)
      if (prev && prev.temperature !== p.temperature) {
        const k = speedFor(p.temperature) / speedFor(prev.temperature)
        mols.forEach((o) => o.v.multiplyScalar(k))
      }
      // Hot = reddish, cold = bluish
      const c = new THREE.Color().setHSL(0.55 - 0.55 * ((p.temperature - 100) / 700), 0.9, 0.55)
      mols.forEach((o) => o.m.material.color.copy(c))
      hits = 0
      clock = 0
      measured = NaN
    }
    build(initial)

    return {
      update(dt) {
        const half = BOX / 2 - 0.16
        mols.forEach(({ m, v }) => {
          m.position.addScaledVector(v, dt)
          for (const ax of ['x', 'z']) {
            if (Math.abs(m.position[ax]) > half) {
              m.position[ax] = Math.sign(m.position[ax]) * half
              v[ax] *= -1
              hits += 2 * Math.abs(v[ax]) // momentum given to the wall
            }
          }
          if (m.position.y < 0.16) { m.position.y = 0.16; v.y *= -1; hits += 2 * Math.abs(v.y) }
          if (m.position.y > height - 0.16) { m.position.y = height - 0.16; v.y *= -1; hits += 2 * Math.abs(v.y) }
        })
        clock += dt
        if (clock > 1.5) { // measure over 1.5 s windows
          const area = 4 * BOX * height + 2 * BOX * BOX
          measured = hits / clock / area
          hits = 0
          clock = 0
        }
      },
      setParams: build,
      reset() { build(p) },
      readouts: () => {
        // Kinetic theory (mass = 1): P = N·v² / (3V). Measured P = wall impulse / (time × area).
        // Both are in the SAME units, so they should agree (within random noise).
        const v = speedFor(p.temperature)
        const vol = BOX * BOX * height
        const theory = (mols.length * v * v) / (3 * vol)
        return [
          ['Theory P = N·m·v² / 3V', fmt(theory, 3)],
          ['Measured P (wall hits)', Number.isFinite(measured) ? fmt(measured, 3) : 'measuring…'],
          ['Molecule speed ∝ √T', fmt(v, 2)],
          ['PV / T (Boyle + Charles → constant for fixed N)', fmt((theory * vol) / p.temperature, 3)],
        ]
      },
      legend: [['#38bdf8', 'cold molecules'], ['#f97316', 'hot molecules'], ['#475569', 'piston']],
    }
  },
}
