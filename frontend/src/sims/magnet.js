// magnet.js — Two bar magnets and their MAGNETIC FIELD LINES (also works for + / − electric charges).
// Each magnet is modelled as a N "charge" and a S "charge" at its ends; the field at any point is the
// sum of 1/r² pulls. We trace field lines from every N end until they reach a S end (or leave).
// VISUAL MEMORY: "lines leave North, enter South; like poles push the lines apart, unlike poles join them".
// Topics: Exploring Magnets (6), Moving Charges and Magnetism (12), Electric Charges and Fields (12).
import * as THREE from 'three'
import { fmt } from './common.js'
import { clear, flat, label, line, mat } from './kit.js'

export default {
  create({ scene, camera, controls }, initial) {
    const root = new THREE.Group()
    scene.add(root)
    camera.position.set(0, 0, 22)
    controls.target.set(0, 0, 0)
    let p

    function build(params) {
      p = { ...params }
      clear(root)
      const d = p.distance              // gap between the two magnets' centres
      const flip = p.facing >= 0.5      // 1 = like poles face each other (N–N) → repel
      const L = 3                       // magnet length
      // pole list: [x, y, sign] (+1 = N, −1 = S), scaled by strength
      const poles = [[-d / 2 - L / 2, 0, -1], [-d / 2 + L / 2, 0, 1]]   // left magnet: S ... N →
      poles.push(flip ? [d / 2 - L / 2, 0, 1] : [d / 2 - L / 2, 0, -1], flip ? [d / 2 + L / 2, 0, -1] : [d / 2 + L / 2, 0, 1])
      // draw the two magnets: red half = N, blue half = S
      for (const [cx, nRight] of [[-d / 2, true], [d / 2, !flip]]) {
        const n = new THREE.Mesh(new THREE.BoxGeometry(L / 2, 1, 1), mat(0xdc2626))
        const s = new THREE.Mesh(new THREE.BoxGeometry(L / 2, 1, 1), mat(0x2563eb))
        n.position.x = cx + (nRight ? L / 4 : -L / 4)
        s.position.x = cx + (nRight ? -L / 4 : L / 4)
        root.add(n, s, label('N', n.position.x, 0.9, 0.6, { size: 0.45 }), label('S', s.position.x, 0.9, 0.6, { size: 0.45 }))
      }
      // field at (x, y)
      const field = (x, y) => {
        let fx = 0, fy = 0
        for (const [px, py, q] of poles) {
          const dx = x - px, dy = y - py, r2 = dx * dx + dy * dy + 0.05, r = Math.sqrt(r2)
          fx += (q * dx) / (r2 * r); fy += (q * dy) / (r2 * r)
        }
        return [fx, fy]
      }
      // trace lines from each N pole in a fan of directions
      const nLines = Math.round(p.lines)
      for (const [px, py, q] of poles) {
        if (q < 0) continue
        for (let k = 0; k < nLines; k++) {
          const a = (k / nLines) * Math.PI * 2
          let x = px + Math.cos(a) * 0.35, y = py + Math.sin(a) * 0.35
          const pts = [[x, y, 0]]
          for (let i = 0; i < 900; i++) {
            const [fx, fy] = field(x, y)
            const m = Math.hypot(fx, fy) || 1
            x += (fx / m) * 0.08; y += (fy / m) * 0.08
            pts.push([x, y, 0])
            if (Math.abs(x) > 16 || Math.abs(y) > 10) break
            if (poles.some(([sx, sy, sq]) => sq < 0 && Math.hypot(x - sx, y - sy) < 0.3)) break
          }
          root.add(line(pts, 0xfbbf24, 0.85))
        }
      }
      // little compass needles show the direction at grid points
      for (let gx = -12; gx <= 12; gx += 3) {
        for (let gy = -6; gy <= 6; gy += 3) {
          if (Math.abs(gy) < 1.5 && Math.abs(gx) < d / 2 + L) continue
          const [fx, fy] = field(gx, gy)
          const needle = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.8, 8), flat(0xe2e8f0))
          needle.position.set(gx, gy, -0.2)
          needle.rotation.z = Math.atan2(fy, fx) - Math.PI / 2
          root.add(needle)
        }
      }
    }
    build(initial)

    return {
      update() {},
      setParams: build,
      reset() { build(p) },
      readouts() {
        const like = p.facing >= 0.5
        return [
          ['Facing poles', like ? 'N ↔ N (like)' : 'N ↔ S (unlike)'],
          ['Force', like ? 'REPEL (push apart)' : 'ATTRACT (pull together)'],
          ['Force ∝ 1/d²', `${fmt(100 / (p.distance * p.distance), 2)} (relative)`],
          ['Rule', 'Lines leave N, enter S, never cross'],
        ]
      },
      legend: [['#fbbf24', 'field lines'], ['#dc2626', 'North pole'], ['#2563eb', 'South pole'], ['#e2e8f0', 'compass needle']],
    }
  },
}
