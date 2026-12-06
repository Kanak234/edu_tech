// solar_system.js — Planets orbit the Sun with their REAL periods (Kepler's 3rd law: T² ∝ a³),
// so Mercury visibly races while Neptune crawls. Distances are compressed (√a) to fit the screen.
// TAP ANY BODY (Sun, a planet or the Moon): a card shows its real facts — size, distance, day,
// year, moons, gravity, temperature — and India's mission to it (Aditya-L1, Chandrayaan, Mangalyaan…).
// The camera then follows that body. pick() is called by SimCanvas when the user taps the 3D view.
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
// Facts for the tap card. Rows = [label, value]. Numbers rounded to school-book values.
const INFO = {
  Sun: { kind: 'Star (yellow dwarf, G-type)', rows: [['Diameter', '1,392,700 km (109 Earths)'], ['Surface temperature', '≈ 5,500 °C'], ['Core temperature', '≈ 15 million °C'], ['Age', '≈ 4.6 billion years'], ['Light to Earth', '8 min 20 s']],
    fact: 'Holds 99.8% of all the mass in the solar system. It shines by nuclear fusion: hydrogen → helium.', india: 'ISRO\'s Aditya-L1 (launched 2 Sep 2023) watches the Sun from the L1 point, 1.5 million km from Earth.' },
  Mercury: { kind: 'Rocky planet — closest to the Sun', rows: [['Diameter', '4,879 km'], ['Distance from Sun', '58 million km (0.39 AU)'], ['Day (sunrise to sunrise)', '176 Earth days'], ['Year', '88 Earth days'], ['Moons', '0'], ['Gravity', '0.38 × Earth'], ['Temperature', '−180 °C to 430 °C']],
    fact: 'Smallest planet; almost no atmosphere, so nights are freezing and days are scorching.', india: '' },
  Venus: { kind: 'Rocky planet — the hottest', rows: [['Diameter', '12,104 km'], ['Distance from Sun', '108 million km (0.72 AU)'], ['Day (one spin)', '243 Earth days — longer than its year!'], ['Year', '225 Earth days'], ['Moons', '0'], ['Gravity', '0.91 × Earth'], ['Temperature', '≈ 465 °C']],
    fact: 'Thick CO₂ air traps heat (runaway greenhouse effect). It spins backwards — the Sun rises in the west.', india: 'ISRO\'s planned Venus Orbiter Mission (Shukrayaan) will study its atmosphere.' },
  Earth: { kind: 'Rocky planet — our home', rows: [['Diameter', '12,742 km'], ['Distance from Sun', '150 million km (1 AU)'], ['Day', '24 hours'], ['Year', '365.25 days'], ['Moons', '1'], ['Gravity', '9.8 m/s²'], ['Air', '78% nitrogen, 21% oxygen']],
    fact: 'The only planet known to have life and liquid water on its surface (71% is ocean).', india: '' },
  Moon: { kind: 'Earth\'s natural satellite', rows: [['Diameter', '3,474 km'], ['Distance from Earth', '384,400 km'], ['Orbit around Earth', '27.3 days'], ['Gravity', '0.17 × Earth (1/6)'], ['Temperature', '−170 °C to 120 °C']],
    fact: 'Always shows the same face to Earth. Its gravity causes our ocean tides.', india: 'Chandrayaan-1 found water molecules (2009); Chandrayaan-3 landed near the south pole on 23 Aug 2023 — India was the first to land there.' },
  Mars: { kind: 'Rocky planet — the red planet', rows: [['Diameter', '6,779 km'], ['Distance from Sun', '228 million km (1.52 AU)'], ['Day', '24 h 37 min'], ['Year', '687 Earth days'], ['Moons', '2 (Phobos, Deimos)'], ['Gravity', '0.38 × Earth'], ['Temperature', 'average ≈ −65 °C']],
    fact: 'Red because of iron oxide (rust) dust. Has Olympus Mons, the tallest volcano in the solar system.', india: 'Mangalyaan (Mars Orbiter Mission) reached Mars on 24 Sep 2014 — India was the first country to succeed on its first attempt.' },
  Jupiter: { kind: 'Gas giant — the largest planet', rows: [['Diameter', '139,820 km (11 Earths)'], ['Distance from Sun', '778 million km (5.2 AU)'], ['Day', '≈ 10 hours (fastest spin)'], ['Year', '11.9 Earth years'], ['Moons', '95+ (Ganymede is the biggest moon)'], ['Gravity', '2.5 × Earth'], ['Made of', 'mostly hydrogen and helium']],
    fact: 'The Great Red Spot is a storm bigger than Earth that has lasted for centuries.', india: '' },
  Saturn: { kind: 'Gas giant — the ringed planet', rows: [['Diameter', '116,460 km'], ['Distance from Sun', '1.43 billion km (9.5 AU)'], ['Day', '≈ 10.5 hours'], ['Year', '29.5 Earth years'], ['Moons', 'the most of any planet (Titan is the largest)'], ['Gravity', '1.07 × Earth'], ['Rings', 'ice and rock pieces']],
    fact: 'It is so light (less dense than water) that it would float in a giant bathtub.', india: '' },
  Uranus: { kind: 'Ice giant', rows: [['Diameter', '50,724 km'], ['Distance from Sun', '2.87 billion km (19.2 AU)'], ['Day', '17 h 14 min'], ['Year', '84 Earth years'], ['Moons', 'about 28'], ['Gravity', '0.89 × Earth'], ['Temperature', '≈ −195 °C']],
    fact: 'It spins on its side (tilted about 98°), probably after a giant collision. Methane makes it blue-green.', india: '' },
  Neptune: { kind: 'Ice giant — farthest planet', rows: [['Diameter', '49,244 km'], ['Distance from Sun', '4.5 billion km (30 AU)'], ['Day', '16 h 6 min'], ['Year', '165 Earth years'], ['Moons', '16 (Triton is the largest)'], ['Gravity', '1.14 × Earth'], ['Winds', 'up to ≈ 2,000 km/h — the fastest']],
    fact: 'Found in 1846 by mathematics (its pull on Uranus) before anyone saw it in a telescope.', india: '' },
}
export const infoFor = (name) => (INFO[name] ? { title: name, ...INFO[name] } : null)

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
    sun.userData.body = 'Sun'
    // highlight ring that marks the tapped body
    const marker = new THREE.Mesh(new THREE.TorusGeometry(1, 0.06, 8, 48), new THREE.MeshBasicMaterial({ color: 0xfacc15 }))
    marker.rotation.x = Math.PI / 2
    marker.visible = false
    root.add(marker)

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
      planet.userData.body = name
      root.add(ring, planet)
      return { name, a, T, r, ring, planet, angle: startAngle, size }
    })
    // The Moon goes round the Earth (27.3 days); drawn a little bigger than real so it can be tapped.
    const earth = bodies[2]
    const moon = new THREE.Mesh(new THREE.SphereGeometry(0.16, 20, 12), new THREE.MeshStandardMaterial({ color: 0xd1d5db, roughness: 0.9 }))
    moon.userData.body = 'Moon'
    root.add(moon)
    let moonAngle = 0
    let selected = null // { obj, name, size }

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
    const place = () => {
      bodies.forEach((b) => b.planet.position.set(Math.cos(b.angle) * b.r, 0, Math.sin(b.angle) * b.r))
      moon.position.set(earth.planet.position.x + Math.cos(moonAngle) * 0.9, 0, earth.planet.position.z + Math.sin(moonAngle) * 0.9)
      moon.visible = earth.planet.visible
      if (selected) {
        // keep the yellow ring on the tapped body and let the camera follow it
        marker.position.copy(selected.obj.position)
        controls.target.lerp(selected.obj.position, 0.15)
      }
    }
    place()

    return {
      update(dt) {
        const dYears = (dt * p.speed) / SECONDS_PER_EARTH_YEAR
        years += dYears
        bodies.forEach((b) => { b.angle -= (2 * Math.PI * dYears) / b.T })
        moonAngle -= (2 * Math.PI * dYears) / (27.3 / 365.25)
        place()
        sun.rotation.y += dt * 0.2
      },
      setParams: build,
      reset() {
        years = 0
        selected = null
        marker.visible = false
        controls.target.set(0, 0, 0)
        bodies.forEach((b, i) => { b.angle = i * 1.3 })
        place()
      },
      // Called by SimCanvas on a tap: find the body under the finger and return its fact card.
      pick(raycaster) {
        const targets = [sun, moon, ...bodies.filter((b) => b.planet.visible).map((b) => b.planet)]
        const hit = raycaster.intersectObjects(targets, false)[0]
        if (!hit) return null
        const obj = hit.object
        const name = obj.userData.body
        const size = name === 'Sun' ? 2.4 : name === 'Moon' ? 0.16 : bodies.find((b) => b.name === name).size
        selected = { obj, name, size }
        marker.scale.setScalar(size * 1.6)
        marker.visible = name !== 'Sun'
        return infoFor(name)
      },
      readouts() {
        const shown = bodies.slice(0, p.planets)
        const out = [['Earth years passed', fmt(years, 2)]]
        shown.slice(-3).forEach((b) => out.push([`${b.name}: T²/a³ (Kepler)`, fmt((b.T * b.T) / (b.a * b.a * b.a), 3)]))
        if (selected) {
          const b = bodies.find((x) => x.name === selected.name)
          if (b) out.unshift([`${b.name}: orbit progress`, `${fmt((((-b.angle % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) / (2 * Math.PI) * 100, 0)}%`])
        }
        out.push(['Tip', 'Tap the Sun, a planet or the Moon for details'])
        return out
      },
    }
  },
}
