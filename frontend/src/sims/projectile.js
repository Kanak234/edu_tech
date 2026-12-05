// projectile.js — Projectile motion. Ball launched with speed u at angle θ under gravity g.
// Physics used: x = u cosθ·t,  y = u sinθ·t − ½gt²,  T = 2u sinθ/g,  H = u²sin²θ/2g,  R = u²sin2θ/g.
// Arrows show the velocity components: the horizontal one never changes (key insight!).
import * as THREE from 'three'
import { disposeObject, fmt, makeLabel } from './common.js'

export default {
  create({ scene, camera, controls }, initial) {
    const root = new THREE.Group()
    scene.add(root)
    const grid = new THREE.GridHelper(40, 40, 0x334155, 0x1e293b)
    root.add(grid)
    camera.position.set(0, 10, 30)
    controls.target.set(0, 5, 0)

    const ball = new THREE.Mesh(
      new THREE.SphereGeometry(0.45, 32, 16),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0x7c2d12, roughness: 0.4 }),
    )
    root.add(ball)
    const arrowX = new THREE.ArrowHelper(new THREE.Vector3(1, 0, 0), new THREE.Vector3(), 2, 0x22d3ee, 0.5, 0.3)
    const arrowY = new THREE.ArrowHelper(new THREE.Vector3(0, 1, 0), new THREE.Vector3(), 2, 0xf43f5e, 0.5, 0.3)
    root.add(arrowX, arrowY)

    let dyn = null // objects rebuilt whenever params change
    let p, S, T, H, R, ux, uy, simT, pause, trail, trailPts

    function build(params) {
      p = { ...params }
      if (dyn) disposeObject(dyn)
      dyn = new THREE.Group()
      root.add(dyn)
      const th = (p.angle * Math.PI) / 180
      ux = p.velocity * Math.cos(th)
      uy = p.velocity * Math.sin(th)
      T = (2 * uy) / p.gravity
      H = (uy * uy) / (2 * p.gravity)
      R = ux * T
      S = 24 / Math.max(R, 2 * H, 1) // metres -> scene units so every throw fits the screen
      const x0 = -12

      // Faint full path (where the ball WILL go)
      const pts = []
      for (let i = 0; i <= 120; i++) {
        const t = (T * i) / 120
        pts.push(new THREE.Vector3(x0 + ux * t * S, (uy * t - 0.5 * p.gravity * t * t) * S, 0))
      }
      const path = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(pts),
        new THREE.LineDashedMaterial({ color: 0x64748b, dashSize: 0.4, gapSize: 0.3 }),
      )
      path.computeLineDistances()
      dyn.add(path)

      // Bright trail (where the ball HAS gone)
      trailPts = new Float32Array(121 * 3)
      const tg = new THREE.BufferGeometry()
      tg.setAttribute('position', new THREE.BufferAttribute(trailPts, 3))
      tg.setDrawRange(0, 0)
      trail = new THREE.Line(tg, new THREE.LineBasicMaterial({ color: 0xfbbf24 }))
      dyn.add(trail)

      // Markers: max height and range
      const hx = x0 + (R / 2) * S
      const hLine = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(hx, 0, 0), new THREE.Vector3(hx, H * S, 0)]),
        new THREE.LineDashedMaterial({ color: 0xa78bfa, dashSize: 0.3, gapSize: 0.2 }),
      )
      hLine.computeLineDistances()
      dyn.add(hLine)
      const hl = makeLabel(`H = ${fmt(H, 1)} m`, { size: 0.7, color: '#c4b5fd' })
      hl.position.set(hx, H * S + 1.2, 0)
      const rl = makeLabel(`R = ${fmt(R, 1)} m`, { size: 0.7, color: '#fde68a' })
      rl.position.set(x0 + R * S, -1, 0)
      const launcher = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.8, 0.5, 24), new THREE.MeshStandardMaterial({ color: 0x475569 }))
      launcher.position.set(x0, -0.25, 0)
      dyn.add(hl, rl, launcher)
      simT = 0
      pause = 0
    }

    build(initial)

    return {
      update(dt) {
        if (pause > 0) {
          pause -= dt
          if (pause <= 0) simT = 0
          return
        }
        simT += dt * (T / 3.5) // every throw takes ~3.5 s on screen, whatever its real time
        if (simT >= T) {
          simT = T
          pause = 1.2
        }
        const x = -12 + ux * simT * S
        const y = (uy * simT - 0.5 * p.gravity * simT * simT) * S
        ball.position.set(x, Math.max(0, y) + 0.45, 0)
        // trail
        const n = Math.max(1, Math.round((simT / T) * 120))
        for (let i = 0; i <= n; i++) {
          const t = (simT * i) / n
          trailPts.set([-12 + ux * t * S, (uy * t - 0.5 * p.gravity * t * t) * S, 0], i * 3)
        }
        trail.geometry.attributes.position.needsUpdate = true
        trail.geometry.setDrawRange(0, n + 1)
        // velocity component arrows (length ∝ speed)
        const vy = uy - p.gravity * simT
        const k = 4 / p.velocity
        arrowX.position.copy(ball.position)
        arrowY.position.copy(ball.position)
        arrowX.setLength(Math.max(0.01, ux * k), 0.4, 0.25)
        arrowY.setDirection(new THREE.Vector3(0, Math.sign(vy) || 1, 0))
        arrowY.setLength(Math.max(0.01, Math.abs(vy) * k), 0.4, 0.25)
      },
      setParams: build,
      reset() {
        simT = 0
        pause = 0
      },
      readouts() {
        const vy = uy - p.gravity * simT
        return [
          ['Time of flight T', `${fmt(T)} s`],
          ['Max height H', `${fmt(H)} m`],
          ['Range R', `${fmt(R)} m`],
          ['Horizontal speed (constant)', `${fmt(ux)} m/s`],
          ['Vertical speed now', `${fmt(vy)} m/s`],
        ]
      },
      legend: [['#22d3ee', 'horizontal velocity'], ['#f43f5e', 'vertical velocity'], ['#fbbf24', 'path']],
    }
  },
}
