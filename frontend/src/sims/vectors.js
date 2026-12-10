// vectors.js — Vectors and matrices you can SEE (2 modes):
//   0 = Two 3D vectors a and b: their sum (parallelogram), dot product (angle) and cross product
//       (a vector standing up from the plane, its length = area of the parallelogram)
//   1 = A 2×2 matrix acting on the unit square: the square becomes a parallelogram;
//       its AREA is the determinant (negative = the shape got flipped)
// VISUAL MEMORY: "determinant = how much the matrix stretches area"; "cross product points out of the page".
// Topics: Vectors and 3D Geometry (12), Matrices and Determinants (12).
import * as THREE from 'three'
import { fmt } from './common.js'
import { arrow, clear, flat, grid, label, line } from './kit.js'

export default {
  create({ scene, camera, controls }, initial) {
    const root = new THREE.Group()
    scene.add(root)
    let p, info = {}

    function build(params) {
      p = { ...params }
      clear(root)
      const mode = Math.round(p.mode)
      if (mode === 0) {
        camera.position.set(6, 5, 9); controls.target.set(1.5, 1.5, 0)
        root.add(new THREE.AxesHelper(6))
        const a = new THREE.Vector3(p.ax, p.ay, p.az), b = new THREE.Vector3(p.bx, p.by, p.bz)
        const sum = a.clone().add(b), cross = a.clone().cross(b)
        root.add(arrow([0, 0, 0], a.toArray(), 0xef4444), arrow([0, 0, 0], b.toArray(), 0x3b82f6), arrow([0, 0, 0], sum.toArray(), 0xfbbf24))
        if (cross.length() > 0.01) root.add(arrow([0, 0, 0], cross.clone().multiplyScalar(0.3).toArray(), 0x22c55e))
        // parallelogram a, b (faint) — its area = |a × b|
        const g = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), a, sum, new THREE.Vector3(), sum, b])
        root.add(new THREE.Mesh(g, flat(0xfbbf24, { transparent: true, opacity: 0.18, side: THREE.DoubleSide })))
        root.add(line([a.toArray(), sum.toArray(), b.toArray()], 0x94a3b8, 0.7))
        root.add(label('a', a.x, a.y + 0.5, a.z, { size: 0.45, color: '#fca5a5' }), label('b', b.x, b.y + 0.5, b.z, { size: 0.45, color: '#93c5fd' }),
          label('a + b', sum.x, sum.y + 0.5, sum.z, { size: 0.45, color: '#fde68a' }))
        const ang = a.length() && b.length() ? (Math.acos(Math.max(-1, Math.min(1, a.dot(b) / (a.length() * b.length())))) * 180) / Math.PI : 0
        info = { a, b, sum, cross, dot: a.dot(b), ang }
      } else {
        camera.position.set(1, 1, 10); controls.target.set(1, 1, 0)
        root.add(grid(5, 1))
        const { m11, m12, m21, m22 } = p
        const T = (x, y) => [m11 * x + m12 * y, m21 * x + m22 * y, 0]
        root.add(line([[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0], [0, 0, 0]], 0x94a3b8))   // unit square (before)
        const pts = [T(0, 0), T(1, 0), T(1, 1), T(0, 1)]
        const det = m11 * m22 - m12 * m21
        const shape = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)))
        root.add(new THREE.Mesh(new THREE.ShapeGeometry(shape), flat(det >= 0 ? 0x22c55e : 0xef4444, { transparent: true, opacity: 0.4, side: THREE.DoubleSide })))
        root.add(line([...pts, pts[0]], 0xfbbf24), arrow([0, 0, 0], T(1, 0), 0xef4444), arrow([0, 0, 0], T(0, 1), 0x3b82f6))
        root.add(label(`det = ${fmt(det, 2)}`, pts[2][0], pts[2][1] + 0.7, 0, { size: 0.5 }))
        info = { det }
      }
    }
    build(initial)

    return {
      update() {},
      setParams: build,
      reset() { build(p) },
      readouts() {
        if (Math.round(p.mode) === 1) {
          const d = info.det
          return [['Matrix', `[${fmt(p.m11, 1)} ${fmt(p.m12, 1)}; ${fmt(p.m21, 1)} ${fmt(p.m22, 1)}]`], ['Determinant ad − bc', fmt(d, 2)],
            ['Meaning', d === 0 ? 'square squashed flat → no inverse' : d < 0 ? 'area × |det|, and FLIPPED' : `area × ${fmt(d, 2)}`], ['Inverse exists?', Math.abs(d) > 1e-9 ? 'Yes' : 'No (det = 0)']]
        }
        const { a, b, sum, cross } = info
        const v = (x) => `(${fmt(x.x, 1)}, ${fmt(x.y, 1)}, ${fmt(x.z, 1)})`
        return [['a + b', v(sum)], ['a · b (dot)', `${fmt(info.dot, 2)} → angle ${fmt(info.ang, 1)}°`], ['a × b (cross)', v(cross)],
          ['|a × b| = parallelogram area', fmt(cross.length(), 2)], ['|a|, |b|', `${fmt(a.length(), 2)}, ${fmt(b.length(), 2)}`]]
      },
      legend: [['#ef4444', 'a / first column'], ['#3b82f6', 'b / second column'], ['#fbbf24', 'a + b / new shape'], ['#22c55e', 'a × b (scaled)']],
    }
  },
}
