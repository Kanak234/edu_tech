// kit.js — small building blocks shared by the "visual memory" labs added on 10 Dec
// (magnet, fraction, solids, angles, grapher, ph, globe, incline, probability, sequence).
// WHY: each lab rebuilds its picture when a slider moves; these helpers keep that short and make
// sure old meshes are freed (cheap phones run out of GPU memory otherwise).
import * as THREE from 'three'
import { disposeObject, makeLabel } from './common.js'

// Remove + free everything inside a group (called before redrawing).
export function clear(group) {
  while (group.children.length) disposeObject(group.children[0])
}

// A polyline through points [[x,y,z], ...].
export function line(points, color = 0xffffff, opacity = 1) {
  const g = new THREE.BufferGeometry().setFromPoints(points.map((p) => new THREE.Vector3(...p)))
  return new THREE.Line(g, new THREE.LineBasicMaterial({ color, transparent: opacity < 1, opacity }))
}

// Matte material (lit) and flat material (unlit) in one call.
export const mat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.55, ...extra })
export const flat = (color, extra = {}) => new THREE.MeshBasicMaterial({ color, ...extra })

// Label sprite placed at (x, y, z).
export function label(text, x, y, z = 0, opts = {}) {
  const s = makeLabel(text, { size: 0.5, ...opts })
  s.position.set(x, y, z)
  return s
}

// Flat x–y grid with axes (for graphs and the unit circle). `n` = half-size in units.
export function grid(n = 8, step = 1) {
  const g = new THREE.Group()
  for (let i = -n; i <= n; i += step) {
    const c = i === 0 ? 0x94a3b8 : 0x334155
    g.add(line([[i, -n, 0], [i, n, 0]], c, i === 0 ? 1 : 0.6), line([[-n, i, 0], [n, i, 0]], c, i === 0 ? 1 : 0.6))
  }
  g.add(label('x', n + 0.6, 0.4, 0, { size: 0.45, bg: null }), label('y', 0.4, n + 0.6, 0, { size: 0.45, bg: null }))
  return g
}

// Arrow from a point in a direction (length = |dir|). Used for forces and field directions.
export function arrow(from, dir, color) {
  const v = new THREE.Vector3(...dir)
  const len = Math.max(v.length(), 0.001)
  return new THREE.ArrowHelper(v.normalize(), new THREE.Vector3(...from), len, color, Math.min(0.45, len * 0.35), Math.min(0.3, len * 0.25))
}
