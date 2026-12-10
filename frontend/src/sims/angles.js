// angles.js — Angles, triangles and trigonometry on one board (3 modes):
//   0 = Angle between two rays (acute / right / obtuse / straight / reflex, with the arc drawn)
//   1 = Triangle: two angles from sliders, the third is 180° − A − B; side lengths + Heron's area
//   2 = Unit circle: a point at angle θ; its x is cos θ, its y is sin θ, and tan θ = y / x
// VISUAL MEMORY: "the angle is how far the door opens"; "sin = height, cos = shadow on the floor".
// Topics: Lines and Angles (6, 9), Triangles (7, 9, 10), Heron's Formula (9),
//         Trigonometry (10), Trigonometric Functions (11), Quadrilaterals and Circles (9).
import * as THREE from 'three'
import { fmt } from './common.js'
import { clear, flat, grid, label, line } from './kit.js'

const rad = (d) => (d * Math.PI) / 180

function arcPts(r, a0, a1, cx = 0, cy = 0) {
  const pts = []
  for (let i = 0; i <= 48; i++) {
    const a = a0 + ((a1 - a0) * i) / 48
    pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a), 0])
  }
  return pts
}

export default {
  create({ scene, camera, controls }, initial) {
    const root = new THREE.Group()
    scene.add(root)
    camera.position.set(0, 0, 20)
    controls.target.set(0, 0, 0)
    let p, info = {}

    function build(params) {
      p = { ...params }
      clear(root)
      const mode = Math.round(p.mode)
      const A = p.angle
      if (mode === 0) {
        // two rays from the origin; the arc + name of the angle
        const r = 7
        root.add(line([[0, 0, 0], [r, 0, 0]], 0xe2e8f0), line([[0, 0, 0], [r * Math.cos(rad(A)), r * Math.sin(rad(A)), 0]], 0xfbbf24))
        root.add(line(arcPts(2, 0, rad(A)), 0xf97316))
        const name = A < 90 ? 'Acute' : A === 90 ? 'Right' : A < 180 ? 'Obtuse' : A === 180 ? 'Straight' : 'Reflex'
        info = { name }
        root.add(label(`${fmt(A, 0)}° · ${name}`, 2.8 * Math.cos(rad(A / 2)), 2.8 * Math.sin(rad(A / 2)) + 0.6, 0))
        if (A === 90) root.add(line([[0.8, 0, 0], [0.8, 0.8, 0], [0, 0.8, 0]], 0xf97316))
      } else if (mode === 1) {
        // triangle from angles A (at left) and B (at right) on a base of 8
        const B = Math.min(p.angle2, 179 - A)
        const C = 180 - A - B
        const base = 8
        const c = (base * Math.sin(rad(B))) / Math.sin(rad(C))  // side from left vertex (sine rule)
        const P0 = [-base / 2, -2, 0], P1 = [base / 2, -2, 0]
        const P2 = [P0[0] + c * Math.cos(rad(A)), P0[1] + c * Math.sin(rad(A)), 0]
        const tri = new THREE.Shape([new THREE.Vector2(P0[0], P0[1]), new THREE.Vector2(P1[0], P1[1]), new THREE.Vector2(P2[0], P2[1])])
        root.add(new THREE.Mesh(new THREE.ShapeGeometry(tri), flat(0x0ea5e9, { transparent: true, opacity: 0.25, side: THREE.DoubleSide })))
        root.add(line([P0, P1, P2, P0], 0xe2e8f0))
        root.add(label(`A ${fmt(A, 0)}°`, P0[0] + 1.4, P0[1] + 0.5, 0, { size: 0.4 }), label(`B ${fmt(B, 0)}°`, P1[0] - 1.4, P1[1] + 0.5, 0, { size: 0.4 }),
          label(`C ${fmt(C, 0)}°`, P2[0], P2[1] + 0.7, 0, { size: 0.4 }))
        const a = Math.hypot(P2[0] - P1[0], P2[1] - P1[1]), b = base, s = (a + b + c) / 2
        info = { A, B, C, a, b, c, area: Math.sqrt(Math.max(0, s * (s - a) * (s - b) * (s - c))), s }
      } else {
        // unit circle (radius 5 on screen = 1 unit)
        const R = 5
        root.add(grid(7, 1), line(arcPts(R, 0, Math.PI * 2), 0x64748b))
        const x = Math.cos(rad(A)), y = Math.sin(rad(A))
        root.add(line([[0, 0, 0], [R * x, R * y, 0]], 0xfbbf24))
        root.add(line([[R * x, 0, 0.01], [R * x, R * y, 0.01]], 0xef4444))  // sin = height
        root.add(line([[0, 0, 0.01], [R * x, 0, 0.01]], 0x22c55e))          // cos = shadow
        root.add(line(arcPts(1.2, 0, rad(A)), 0xf97316))
        const dot = new THREE.Mesh(new THREE.SphereGeometry(0.25, 16, 12), flat(0xfbbf24))
        dot.position.set(R * x, R * y, 0)
        root.add(dot, label('sin θ', R * x + 0.9, (R * y) / 2, 0, { size: 0.4, color: '#fca5a5' }), label('cos θ', (R * x) / 2, -0.7, 0, { size: 0.4, color: '#86efac' }))
        info = { x, y }
      }
    }
    build(initial)

    return {
      update() {},
      setParams: build,
      reset() { build(p) },
      readouts() {
        const mode = Math.round(p.mode)
        if (mode === 0) return [['Angle', `${fmt(p.angle, 0)}°`], ['Type', info.name], ['Complement (90° −)', p.angle <= 90 ? `${fmt(90 - p.angle, 0)}°` : '—'], ['Supplement (180° −)', p.angle <= 180 ? `${fmt(180 - p.angle, 0)}°` : '—']]
        if (mode === 1) return [['A + B + C', `${fmt(info.A, 0)} + ${fmt(info.B, 0)} + ${fmt(info.C, 0)} = 180°`], ['Sides a, b, c', `${fmt(info.a, 1)}, ${fmt(info.b, 1)}, ${fmt(info.c, 1)}`], ["Heron's area √(s(s−a)(s−b)(s−c))", fmt(info.area, 2)], ['Type', info.C > 90 || info.A > 90 || info.B > 90 ? 'Obtuse' : Math.abs(info.C - 90) < 0.5 ? 'Right' : 'Acute']]
        const t = Math.abs(info.x) < 1e-6 ? '∞ (undefined)' : fmt(info.y / info.x, 3)
        return [['θ', `${fmt(p.angle, 0)}°`], ['sin θ (height)', fmt(info.y, 3)], ['cos θ (shadow)', fmt(info.x, 3)], ['tan θ = sin/cos', t], ['sin²θ + cos²θ', fmt(info.x ** 2 + info.y ** 2, 3)]]
      },
      legend: [['#fbbf24', 'moving ray'], ['#f97316', 'angle arc'], ['#ef4444', 'sin (unit circle)'], ['#22c55e', 'cos (unit circle)']],
    }
  },
}
