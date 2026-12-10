// incline.js — A block on a ramp: weight, normal force and friction drawn as arrows.
// The block slides only when the pull down the ramp (mg·sinθ) beats the friction limit (μ·mg·cosθ).
// VISUAL MEMORY: "friction is the ramp's grip — rough ramp, strong grip"; "pressure = force ÷ area".
// Topics: Force and Pressure (8), Friction (8), (also Laws of Motion, 9/11).
import * as THREE from 'three'
import { fmt } from './common.js'
import { clear, label, mat } from './kit.js'

const g = 9.8
const rad = (d) => (d * Math.PI) / 180

export default {
  create({ scene, camera, controls }, initial) {
    const root = new THREE.Group()
    scene.add(root)
    camera.position.set(0, 3, 17)
    controls.target.set(0, 1, 0)
    let p, ramp, block, arrows, s, v

    function build(params) {
      p = { ...params }
      clear(root)
      const th = rad(p.angle)
      ramp = new THREE.Group()
      ramp.rotation.z = th
      ramp.position.set(-6, -2, 0)
      // ramp surface: rougher = darker, bumpier colour
      const surf = new THREE.Mesh(new THREE.BoxGeometry(14, 0.3, 3), mat(new THREE.Color().setHSL(0.08, 0.5, 0.55 - p.mu * 0.3)))
      surf.position.x = 7
      ramp.add(surf)
      const size = 0.8 + Math.cbrt(p.mass) * 0.35
      block = new THREE.Mesh(new THREE.BoxGeometry(size, size, size), mat(0x0ea5e9))
      ramp.add(block)
      // three force arrows made ONCE; place() only turns/stretches them (no new objects per frame)
      arrows = [0xef4444, 0x22c55e, 0xfbbf24].map((c) => new THREE.ArrowHelper(new THREE.Vector3(1, 0, 0), new THREE.Vector3(), 1, c, 0.4, 0.28))
      ramp.add(...arrows)
      root.add(ramp, label(`θ = ${fmt(p.angle, 0)}°`, -4.5, -1.5, 1, { size: 0.45 }))
      s = 11; v = 0 // start high on the ramp (distance along the ramp from its foot)
      place(size)
    }
    function place(size = block.geometry.parameters.width) {
      block.position.set(s, 0.15 + size / 2, 0)
      // forces in the ramp's own frame (x along ramp, y perpendicular)
      const th = rad(p.angle), W = p.mass * g, k = 0.12
      const c = new THREE.Vector3(s, 0.15 + size / 2, 0.6)
      const fr = Math.min(p.mu * W * Math.cos(th), W * Math.sin(th))
      // [direction, length] in the ramp frame: weight (down, tilted), normal (out of the ramp), friction (up the ramp)
      const f = [[new THREE.Vector3(-Math.sin(th), -Math.cos(th), 0), W * k], [new THREE.Vector3(0, 1, 0), W * Math.cos(th) * k], [new THREE.Vector3(1, 0, 0), Math.max(fr * k, 0.05)]]
      arrows.forEach((a, i) => { a.position.copy(c); a.setDirection(f[i][0]); a.setLength(f[i][1], Math.min(0.45, f[i][1] * 0.35), Math.min(0.3, f[i][1] * 0.25)) })
    }
    build(initial)

    return {
      update(dt) {
        const th = rad(p.angle)
        const down = g * Math.sin(th), grip = p.mu * g * Math.cos(th)
        if (v > 0 || down > grip) {
          const a = down - grip
          v = Math.max(0, v + a * dt)
          s = Math.max(0.6, s - v * dt * 0.5)
          if (s <= 0.6) { s = 11; v = 0 } // reached the bottom → start again
          place()
        }
      },
      setParams: build,
      reset() { build(p) },
      readouts() {
        const th = rad(p.angle), W = p.mass * g
        const down = W * Math.sin(th), limit = p.mu * W * Math.cos(th)
        const slides = down > limit
        return [
          ['Weight mg', `${fmt(W, 1)} N`],
          ['Pull down ramp mg·sinθ', `${fmt(down, 1)} N`],
          ['Max friction μ·mg·cosθ', `${fmt(limit, 1)} N`],
          ['Result', slides ? `SLIDES, a = ${fmt(g * (Math.sin(th) - p.mu * Math.cos(th)), 2)} m/s²` : 'STAYS (friction holds it)'],
          ['Slides when tanθ > μ', `θ > ${fmt((Math.atan(p.mu) * 180) / Math.PI, 1)}°`],
        ]
      },
      legend: [['#ef4444', 'weight (mg)'], ['#22c55e', 'normal force'], ['#fbbf24', 'friction (up the ramp)']],
    }
  },
}
