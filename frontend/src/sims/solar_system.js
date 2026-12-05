// solar_system.js — Planets orbit the Sun with their REAL periods (Kepler's 3rd law: T² ∝ a³),
// so Mercury visibly races while Neptune crawls. Distances are compressed (√a) to fit the screen.
import * as THREE from 'three'
import { fmt, makeLabel } from './common.js'

// name, distance a (AU), period T (Earth years), size (visual), colour
const PLANETS = [
  ['Mercury', 0.39, 0.241, 0.25, 0x9ca3af],
  ['Venus', 0.72, 0.615, 0.4, 0xfbbf24],
  ['Earth', 1.0, 1.0, 0.42, 0x3b82f6],
  ['Mars', 1.52, 1.881, 0.32, 0xef4444],
  ['Jupiter', 5.2, 11.86, 1.0, 0xd97706],
  ['Saturn', 9.54, 29.46, 0.85, 0xfde68a],
  ['Uranus', 19.2, 84.01, 0.6, 0x67e8f9],
  ['Neptune', 30.06, 164.8, 0.58, 0x6366f1],
]
const SECONDS_PER_EARTH_YEAR = 8 // at speed 1×, Earth completes an orbit every 8 s

export default {
  create({ scene, camera, controls }, initial) {
    const root = new THREE.Group()
    scene.add(root)
    camera.position.set(0, 26, 30)
    controls.target.set(0, 0, 0)

    // Stars
    const starPos = new Float32Array(1500 * 3)
    for (let i = 0; i < starPos.length; i++) starPos[i] = (Math.random() - 0.5) * 400
    const stars = new THREE.Points(
      new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(starPos, 3)),
      new THREE.PointsMaterial({ color: 0xffffff, size: 0.6, sizeAttenuation: true }),
    )
    root.add(stars)
    const sun = new THREE.Mesh(new THREE.SphereGeometry(1.8, 48, 24), new THREE.MeshBasicMaterial({ color: 0xffc94d }))
    const glow = new THREE.Mesh(
      new THREE.SphereGeometry(2.4, 32, 16),
      new THREE.MeshBasicMaterial({ color: 0xff9d00, transparent: true, opacity: 0.18 }),
    )
    const sunLight = new THREE.PointLight(0xfff2cc, 3, 0, 0)
    root.add(sun, glow, sunLight)

    const bodies = PLANETS.map(([name, a, T, size, color], i) => {
      const r = 3 + Math.sqrt(a) * 4.2 // compressed distance
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(r - 0.03, r + 0.03, 128),
        new THREE.MeshBasicMaterial({ color: 0x334155, side: THREE.DoubleSide }),
      )
      ring.rotation.x = -Math.PI / 2
      const planet = new THREE.Mesh(new THREE.SphereGeometry(size, 32, 16), new THREE.MeshStandardMaterial({ color, roughness: 0.7 }))
      if (name === 'Saturn') {
        const rings = new THREE.Mesh(
          new THREE.RingGeometry(size * 1.3, size * 2.1, 64),
          new THREE.MeshBasicMaterial({ color: 0xe5d3a1, side: THREE.DoubleSide, transparent: true, opacity: 0.7 }),
        )
        rings.rotation.x = -Math.PI / 2.4
        planet.add(rings)
      }
      const label = makeLabel(name, { size: 0.55 })
      label.position.y = size + 0.7
      planet.add(label)
      const startAngle = i * 1.3
      root.add(ring, planet)
      return { name, a, T, r, ring, planet, angle: startAngle }
    })

    let p
    let years = 0
    function build(params) {
      p = { ...params }
      bodies.forEach((b, i) => {
        const on = i < p.planets
        b.planet.visible = on
        b.ring.visible = on
      })
    }
    build(initial)
    const place = () => bodies.forEach((b) => b.planet.position.set(Math.cos(b.angle) * b.r, 0, Math.sin(b.angle) * b.r))
    place()

    return {
      update(dt) {
        const dYears = (dt * p.speed) / SECONDS_PER_EARTH_YEAR
        years += dYears
        bodies.forEach((b) => { b.angle -= (2 * Math.PI * dYears) / b.T })
        place()
        sun.rotation.y += dt * 0.2
      },
      setParams: build,
      reset() {
        years = 0
        bodies.forEach((b, i) => { b.angle = i * 1.3 })
        place()
      },
      readouts() {
        const shown = bodies.slice(0, p.planets)
        const out = [['Earth years passed', fmt(years, 2)]]
        shown.slice(-3).forEach((b) => out.push([`${b.name}: T²/a³ (Kepler)`, fmt((b.T * b.T) / (b.a * b.a * b.a), 3)]))
        return out
      },
    }
  },
}
