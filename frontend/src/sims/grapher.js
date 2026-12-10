// grapher.js — Graphs of equations, drawn live (3 modes):
//   0 = Straight line  y = m·x + c          (slope = steepness, c = where it cuts the y-axis)
//   1 = Parabola       y = a·x² + b·x + c    (roots, vertex, discriminant; tangent at x = p)
//   2 = Two lines      y = m·x + c and y = −x + k → where they meet = the solution of the pair
//   3 = Area under a curve (definite integral of the parabola from 0 to p, shaded)
//   4 = Growth / decay  y = c·e^(a·x) with its slope field (solution of dy/dx = a·y)
// VISUAL MEMORY: "the answer of an equation is where the graph touches the x-axis".
// Topics: Simple / Linear Equations (7, 8), Polynomials (9, 10), Coordinate Geometry (9, 10),
//         Linear Equations in Two Variables (9), Pair of Linear Equations (10), Quadratic Equations (10, 11),
//         Straight Lines and Conics (11), Limits and Derivatives (11), Applications of Derivatives (12),
//         Linear Inequalities (11), Linear Programming (12), Integrals (12), Differential Equations (12).
import * as THREE from 'three'
import { fmt } from './common.js'
import { clear, flat, grid, label, line } from './kit.js'

const N = 8 // graph shows −8..8 on both axes

export default {
  create({ scene, camera, controls }, initial) {
    const root = new THREE.Group()
    scene.add(root)
    camera.position.set(0, 0, 21)
    controls.target.set(0, 0, 0)
    let p, info = {}

    const dot = (x, y, color) => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 12), flat(color)); m.position.set(x, y, 0.05); return m }
    const plot = (f, color) => {
      const pts = []
      for (let x = -N; x <= N + 1e-9; x += 0.05) { const y = f(x); if (Math.abs(y) <= N + 2) pts.push([x, Math.max(-N - 2, Math.min(N + 2, y)), 0.02]) }
      return line(pts, color)
    }

    function build(params) {
      p = { ...params }
      clear(root)
      root.add(grid(N, 1))
      const mode = Math.round(p.mode)
      const { a, b, c } = p
      if (mode === 0 || mode === 2) {
        root.add(plot((x) => a * x + c, 0xfbbf24))
        const xr = a !== 0 ? -c / a : null
        if (xr !== null && Math.abs(xr) <= N) root.add(dot(xr, 0, 0xef4444))
        root.add(dot(0, c, 0x22c55e))
        info = { root: xr }
        if (mode === 2) {
          const k = b
          root.add(plot((x) => -x + k, 0x38bdf8))
          if (a !== -1) {
            const xi = (k - c) / (a + 1), yi = a * xi + c
            info.meet = [xi, yi]
            if (Math.abs(xi) <= N && Math.abs(yi) <= N) root.add(dot(xi, yi, 0xf472b6), label(`(${fmt(xi, 1)}, ${fmt(yi, 1)})`, xi, yi + 0.9, 0, { size: 0.4 }))
          } else info.meet = null
        }
      } else if (mode === 3) {
        // AREA UNDER THE CURVE: thin strips from 0 to p (Riemann sum) — the picture of an integral
        const f = (x) => a * x * x + b * x + c
        root.add(plot(f, 0xfbbf24))
        const t = p.tangent, n = 40, dx = t / n
        for (let i = 0; i < n; i++) {
          const x = (i + 0.5) * dx, y = Math.max(-N, Math.min(N, f(x)))
          const strip = new THREE.Mesh(new THREE.PlaneGeometry(Math.abs(dx) * 0.92, Math.abs(y) || 0.001),
            flat(y >= 0 ? 0x22c55e : 0xef4444, { transparent: true, opacity: 0.45, side: THREE.DoubleSide }))
          strip.position.set(x, y / 2, 0.01)
          root.add(strip)
        }
        const F = (x) => (a * x ** 3) / 3 + (b * x * x) / 2 + c * x   // antiderivative
        info = { area: F(t) - F(0), t }
      } else if (mode === 4) {
        // GROWTH / DECAY: y = c·e^(a·x) solves dy/dx = a·y; short arrows show the slope everywhere
        const c0 = c === 0 ? 1 : c
        const f = (x) => c0 * Math.exp(a * x)
        for (let gx = -N + 1; gx < N; gx += 2) {
          for (let gy = -N + 1; gy < N; gy += 2) {
            const m = a * gy, len = 0.7 / Math.hypot(1, m)
            root.add(line([[gx - len, gy - m * len, 0], [gx + len, gy + m * len, 0]], 0x64748b, 0.8))
          }
        }
        root.add(plot(f, 0xfbbf24), dot(0, c0, 0x22c55e))
        info = { c0, double: a !== 0 ? Math.log(2) / Math.abs(a) : null }
      } else {
        const f = (x) => a * x * x + b * x + c
        root.add(plot(f, 0xfbbf24))
        const D = b * b - 4 * a * c
        const roots = a === 0 ? (b !== 0 ? [-c / b] : []) : D < 0 ? [] : D === 0 ? [-b / (2 * a)] : [(-b - Math.sqrt(D)) / (2 * a), (-b + Math.sqrt(D)) / (2 * a)]
        roots.forEach((r) => Math.abs(r) <= N && root.add(dot(r, 0, 0xef4444)))
        const vx = a !== 0 ? -b / (2 * a) : 0
        if (a !== 0 && Math.abs(vx) <= N && Math.abs(f(vx)) <= N) root.add(dot(vx, f(vx), 0x22c55e))
        // tangent at x = t: slope = derivative 2ax + b
        const t = p.tangent, slope = 2 * a * t + b
        root.add(plot((x) => f(t) + slope * (x - t), 0xf472b6))
        if (Math.abs(f(t)) <= N) root.add(dot(t, f(t), 0xf472b6))
        info = { D, roots, vx, vy: f(vx), slope, t }
      }
    }
    build(initial)

    return {
      update() {},
      setParams: build,
      reset() { build(p) },
      readouts() {
        const mode = Math.round(p.mode)
        if (mode === 0) return [['Equation', `y = ${fmt(p.a, 1)}x + ${fmt(p.c, 1)}`], ['Slope m (steepness)', fmt(p.a, 2)], ['Cuts y-axis at', `(0, ${fmt(p.c, 1)})`], ['Solution of y = 0', info.root === null ? 'none (flat line)' : `x = ${fmt(info.root, 2)}`]]
        if (mode === 3) return [['Curve', `y = ${fmt(p.a, 1)}x² + ${fmt(p.b, 1)}x + ${fmt(p.c, 1)}`], [`∫₀^${fmt(info.t, 1)} y dx (area)`, fmt(info.area, 3)], ['Picture', 'sum of thin strips → exact area as strips get thinner'], ['Green / red', 'area above / below the x-axis']]
        if (mode === 4) return [['Equation', `dy/dx = ${fmt(p.a, 1)}·y`], ['Solution', `y = ${fmt(info.c0, 1)}·e^(${fmt(p.a, 1)}x)`], [p.a > 0 ? 'Doubling time' : 'Half-life', info.double ? fmt(info.double, 2) : '— (no change)'], ['Grey dashes', 'slope at every point (slope field)']]
        if (mode === 2) return [['Line 1', `y = ${fmt(p.a, 1)}x + ${fmt(p.c, 1)}`], ['Line 2', `y = −x + ${fmt(p.b, 1)}`], ['They meet at', info.meet ? `(${fmt(info.meet[0], 2)}, ${fmt(info.meet[1], 2)})` : 'never — parallel (no solution)'], ['Meaning', 'meeting point = solution of the pair']]
        return [
          ['Equation', `y = ${fmt(p.a, 1)}x² + ${fmt(p.b, 1)}x + ${fmt(p.c, 1)}`],
          ['Discriminant D = b² − 4ac', `${fmt(info.D, 2)} → ${info.D > 0 ? '2 real roots' : info.D === 0 ? '1 root' : 'no real roots'}`],
          ['Roots', info.roots.length ? info.roots.map((r) => fmt(r, 2)).join(', ') : '—'],
          ['Vertex', `(${fmt(info.vx, 2)}, ${fmt(info.vy, 2)})`],
          [`Slope at x = ${fmt(info.t, 1)} (dy/dx = 2ax + b)`, fmt(info.slope, 2)],
        ]
      },
      legend: [['#fbbf24', 'graph'], ['#ef4444', 'roots (y = 0)'], ['#22c55e', 'y-intercept / vertex'], ['#f472b6', 'tangent / meeting point'], ['#38bdf8', 'second line']],
    }
  },
}
