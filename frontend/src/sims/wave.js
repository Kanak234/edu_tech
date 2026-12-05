// wave.js — Transverse travelling wave y = A·sin(kx − ωt), with k = 2π/λ and ω = 2πf.
// One particle is red: it only moves UP and DOWN while the wave moves sideways —
// the main idea of a transverse wave.
import * as THREE from 'three'
import { fmt } from './common.js'

export default {
  create({ scene, camera, controls }, initial) {
    const root = new THREE.Group()
    scene.add(root)
    camera.position.set(0, 4, 20)
    controls.target.set(0, 0, 0)

    const COUNT = 80
    const X0 = -16
    const DX = 32 / (COUNT - 1)
    const geo = new THREE.SphereGeometry(0.18, 16, 8)
    const mat = new THREE.MeshStandardMaterial({ color: 0x60a5fa, emissive: 0x1e3a8a })
    const special = new THREE.MeshStandardMaterial({ color: 0xf43f5e, emissive: 0x7f1d1d })
    const balls = []
    for (let i = 0; i < COUNT; i++) {
      const b = new THREE.Mesh(geo, i === 40 ? special : mat)
      b.position.x = X0 + i * DX
      if (i === 40) b.scale.setScalar(1.8)
      root.add(b)
      balls.push(b)
    }
    const lineGeo = new THREE.BufferGeometry().setFromPoints(balls.map((b) => b.position))
    const line = new THREE.Line(lineGeo, new THREE.LineBasicMaterial({ color: 0x334155 }))
    root.add(line)
    const axis = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(X0, 0, 0), new THREE.Vector3(-X0, 0, 0)]),
      new THREE.LineBasicMaterial({ color: 0x1e293b }),
    )
    root.add(axis)

    let p
    let t = 0
    const build = (params) => { p = { ...params } }
    build(initial)

    return {
      update(dt) {
        t += dt
        const k = (2 * Math.PI) / p.wavelength
        const w = 2 * Math.PI * p.frequency
        const pos = lineGeo.attributes.position
        for (let i = 0; i < COUNT; i++) {
          const x = X0 + i * DX
          const y = p.amplitude * 1.5 * Math.sin(k * x - w * t)
          balls[i].position.y = y
          pos.setY(i, y)
        }
        pos.needsUpdate = true
      },
      setParams: build,
      reset() { t = 0 },
      readouts: () => [
        ['Wave speed v = fλ', `${fmt(p.frequency * p.wavelength)} m/s`],
        ['Period T = 1/f', `${fmt(1 / p.frequency)} s`],
        ['Wave number k = 2π/λ', `${fmt((2 * Math.PI) / p.wavelength)} rad/m`],
        ['Amplitude', `${fmt(p.amplitude)} m`],
      ],
      legend: [['#f43f5e', 'one particle (moves only up/down)']],
    }
  },
}
