// pendulum.js — Simple pendulum, solved with the REAL (non-linear) equation θ'' = −(g/L)·sinθ.
// We also show the textbook small-angle formula T = 2π√(L/g) and the MEASURED period,
// so students can see the formula is only exact for small angles.
import * as THREE from 'three'
import { fmt, makeLabel } from './common.js'

export default {
  create({ scene, camera, controls }, initial) {
    const root = new THREE.Group()
    scene.add(root)
    camera.position.set(0, 0, 18)
    controls.target.set(0, -1.5, 0)

    const support = new THREE.Mesh(new THREE.BoxGeometry(8, 0.3, 1.2), new THREE.MeshStandardMaterial({ color: 0x475569 }))
    support.position.y = 3.15
    root.add(support)
    const pivot = new THREE.Group()
    pivot.position.y = 3
    root.add(pivot)
    const rodGeo = new THREE.CylinderGeometry(0.04, 0.04, 1, 8)
    rodGeo.translate(0, -0.5, 0) // top of the rod at the pivot
    const rod = new THREE.Mesh(rodGeo, new THREE.MeshStandardMaterial({ color: 0xcbd5e1 }))
    const bob = new THREE.Mesh(
      new THREE.SphereGeometry(0.5, 32, 16),
      new THREE.MeshStandardMaterial({ color: 0x22d3ee, emissive: 0x0e7490, roughness: 0.3 }),
    )
    pivot.add(rod, bob)
    // Arc showing the swing range
    let arc = null
    let label = null

    let p, theta, omega, t, lastCross, measured, L
    function build(params) {
      p = { ...params }
      L = p.length * 2.2 // metres -> scene units
      rod.scale.y = L
      bob.position.y = -L
      theta = (p.amplitude * Math.PI) / 180
      omega = 0
      t = 0
      lastCross = null
      measured = NaN
      if (arc) { arc.geometry.dispose(); root.remove(arc) }
      const a0 = (p.amplitude * Math.PI) / 180
      const pts = []
      for (let i = 0; i <= 40; i++) {
        const a = -a0 + (2 * a0 * i) / 40
        pts.push(new THREE.Vector3(Math.sin(a) * L, 3 - Math.cos(a) * L, 0))
      }
      arc = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0x334155 }))
      root.add(arc)
      if (label) { label.material.map.dispose(); label.material.dispose(); root.remove(label) }
      label = makeLabel(`L = ${p.length.toFixed(1)} m`, { size: 0.6 })
      label.position.set(0, 3 - L - 1.4, 0)
      root.add(label)
    }
    build(initial)

    return {
      update(dt) {
        // Small fixed sub-steps (semi-implicit Euler) keep the swing stable at any frame rate.
        const steps = 8
        const h = dt / steps
        for (let i = 0; i < steps; i++) {
          const prev = theta
          omega += -(p.gravity / p.length) * Math.sin(theta) * h
          theta += omega * h
          t += h
          // Period measurement: time between two crossings of θ = 0 going the same way.
          if (prev < 0 && theta >= 0) {
            if (lastCross !== null) measured = t - lastCross
            lastCross = t
          }
        }
        pivot.rotation.z = theta
      },
      setParams: build,
      reset() { build(p) },
      readouts() {
        const Tf = 2 * Math.PI * Math.sqrt(p.length / p.gravity)
        return [
          ['Formula T = 2π√(L/g)', `${fmt(Tf)} s`],
          ['Measured period', Number.isFinite(measured) ? `${fmt(measured)} s` : 'measuring…'],
          ['Angle now', `${fmt((theta * 180) / Math.PI, 1)}°`],
          ['Frequency', `${fmt(1 / Tf)} Hz`],
        ]
      },
    }
  },
}
