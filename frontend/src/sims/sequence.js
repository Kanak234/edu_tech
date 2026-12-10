// sequence.js — Number patterns as 3D staircases (4 kinds):
//   0 = Arithmetic progression a, a+d, a+2d …   (every step the same height)
//   1 = Geometric progression a, ar, ar² …      (every step multiplied — grows fast)
//   2 = Square numbers 1, 4, 9 …                (drawn as n × n tiles)
//   3 = Triangular numbers 1, 3, 6 …            (drawn as stacked rows)
// VISUAL MEMORY: "AP = a staircase with equal steps; GP = a rocket; squares are real squares".
// Topics: Patterns in Mathematics (6), Squares and Square Roots (8), Arithmetic Progressions (10),
//         Sequences and Series (11), Binomial Theorem (11, Pascal-like growth).
import * as THREE from 'three'
import { fmt } from './common.js'
import { clear, label, mat } from './kit.js'

export default {
  create({ scene, camera, controls }, initial) {
    const root = new THREE.Group()
    scene.add(root)
    camera.position.set(4, 8, 20)
    controls.target.set(0, 3, 0)
    let p, terms, grow = 0

    function build(params) {
      p = { ...params }
      clear(root)
      grow = 0
      const kind = Math.round(p.kind), n = Math.round(p.n), a = p.a, d = p.d
      terms = Array.from({ length: n }, (_, i) =>
        kind === 0 ? a + i * d : kind === 1 ? a * d ** i : kind === 2 ? (i + 1) ** 2 : ((i + 1) * (i + 2)) / 2)
      const maxAbs = Math.max(1, ...terms.map(Math.abs))
      const scale = 10 / maxAbs // fit the tallest term into 10 units
      if (kind === 2 || kind === 3) {
        // tiles: each term k is drawn as k rows (k×k square, or 1..k triangle), placed side by side
        const tile = Math.min(0.45, 16 / ((n * (n + 1)) / 2 + n))
        let x0 = -((n * (n + 1)) / 2 + n) * tile / 2
        terms.forEach((t, i) => {
          const k = i + 1
          for (let r = 0; r < k; r++) {
            const cols = kind === 2 ? k : r + 1
            for (let c = 0; c < cols; c++) {
              const m = new THREE.Mesh(new THREE.BoxGeometry(tile * 0.88, tile * 0.88, tile * 0.88), mat(kind === 2 ? 0x22c55e : 0xf97316))
              m.position.set(x0 + c * tile + tile / 2, r * tile + tile / 2, 0)
              m.userData.grow = true
              root.add(m)
            }
          }
          if (n <= 14) root.add(label(String(t), x0 + (k * tile) / 2, k * tile + 0.5, 0, { size: 0.35, bg: null }))
          x0 += (k + 1) * tile
        })
        return
      }
      const w = Math.min(1.4, 16 / n)
      terms.forEach((t, i) => {
        const x = (i - (n - 1) / 2) * (w + 0.25)
        const h = Math.abs(t) * scale || 0.02
        const bar = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), mat(t >= 0 ? (kind === 0 ? 0x38bdf8 : 0xa855f7) : 0xef4444))
        bar.position.set(x, t >= 0 ? h / 2 : -h / 2, 0)
        bar.userData.grow = true
        root.add(bar)
        if (n <= 14) root.add(label(fmt(t, Number.isInteger(t) ? 0 : 1), x, Math.abs(t) * scale + 0.7, 0, { size: 0.35, bg: null }))
      })
    }
    build(initial)

    return {
      update(dt) {
        // bars rise once after each change — the eye follows the pattern step by step
        if (grow < 1) {
          grow = Math.min(1, grow + dt * 1.2)
          root.children.forEach((m) => { if (m.userData.grow) m.scale.y = 0.05 + 0.95 * grow })
        }
      },
      setParams: build,
      reset() { build(p) },
      readouts() {
        const kind = Math.round(p.kind), n = Math.round(p.n), a = p.a, d = p.d
        const sum = terms.reduce((x, y) => x + y, 0)
        if (kind === 0) return [['Pattern', `AP: a = ${fmt(a, 1)}, d = ${fmt(d, 1)}`], [`aₙ = a + (n−1)d`, fmt(a + (n - 1) * d, 1)], ['Sₙ = n/2 [2a + (n−1)d]', fmt((n / 2) * (2 * a + (n - 1) * d), 1)], ['First terms', terms.slice(0, 5).map((t) => fmt(t, 1)).join(', ') + ' …']]
        if (kind === 1) return [['Pattern', `GP: a = ${fmt(a, 1)}, r = ${fmt(d, 1)}`], ['aₙ = a·rⁿ⁻¹', fmt(a * d ** (n - 1), 1)], ['Sum of n terms', fmt(sum, 1)], ['First terms', terms.slice(0, 5).map((t) => fmt(t, 1)).join(', ') + ' …']]
        if (kind === 2) return [['Pattern', 'Square numbers n²'], [`${n}² =`, String(n * n)], ['Trick', `1 + 3 + 5 + … (${n} odd numbers) = ${n * n}`], ['√ of last term', String(n)]]
        return [['Pattern', 'Triangular numbers n(n+1)/2'], [`T${n} =`, String((n * (n + 1)) / 2)], ['Trick', 'two triangles make a rectangle n × (n+1)'], ['Sum of first n numbers', String((n * (n + 1)) / 2)]]
      },
      legend: [['#38bdf8', 'AP term'], ['#a855f7', 'GP term'], ['#22c55e', 'square tiles'], ['#f97316', 'triangle tiles']],
    }
  },
}
