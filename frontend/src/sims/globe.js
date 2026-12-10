// globe.js — The Earth in 3 views:
//   0 = Latitude–longitude grid with a pin at the chosen place (equator, tropics, India's box drawn)
//   1 = Inside the Earth: cut-away showing crust, mantle, outer core and inner core
//   2 = Atmosphere layers: troposphere → stratosphere (ozone) → mesosphere → thermosphere → exosphere
// VISUAL MEMORY: "latitude = ladder rungs (flat), longitude = long lines (pole to pole)";
//                "Earth is like a peach: thin skin (crust), flesh (mantle), seed (core)".
// Topics: Locating Places on the Earth (6), Oceans and Continents (6), Understanding the Weather and
//         Atmosphere (7), India: Size, Location and Physical Features (9), Climate of India (9),
//         Interior of the Earth and Plate Tectonics (11), Composition and Structure of the Atmosphere (11).
import * as THREE from 'three'
import { fmt } from './common.js'
import { clear, flat, label, line, mat } from './kit.js'

const R = 4
const rad = (d) => (d * Math.PI) / 180
// lat/lon (degrees) → point on a sphere of radius r
const ll = (lat, lon, r = R) => [r * Math.cos(rad(lat)) * Math.cos(rad(lon)), r * Math.sin(rad(lat)), -r * Math.cos(rad(lat)) * Math.sin(rad(lon))]

const LAYERS = [ // name, outer radius (scene), colour, real thickness
  ['Inner core (solid iron)', 1.2, 0xfde047, '≈1,220 km radius'],
  ['Outer core (liquid iron)', 2.2, 0xf97316, '≈2,260 km'],
  ['Mantle (hot rock)', 3.75, 0xb91c1c, '≈2,900 km'],
  ['Crust (we live here)', 4, 0x78716c, '5–70 km'],
]
const AIR = [['Troposphere (weather)', 4.5, 0x60a5fa, '0–12 km'], ['Stratosphere (ozone layer)', 5.1, 0x818cf8, '12–50 km'], ['Mesosphere (meteors burn)', 5.6, 0xa78bfa, '50–80 km'], ['Thermosphere (auroras, ISS)', 6.2, 0xf0abfc, '80–700 km'], ['Exosphere (satellites)', 6.8, 0xe2e8f0, '700 km +']]

export default {
  create({ scene, camera, controls }, initial) {
    const root = new THREE.Group()
    scene.add(root)
    camera.position.set(4, 3, 16)
    controls.target.set(2, 0, 0)
    let p, spin

    function build(params) {
      p = { ...params }
      clear(root)
      spin = new THREE.Group()
      root.add(spin)
      const mode = Math.round(p.mode)
      if (mode === 0) {
        spin.add(new THREE.Mesh(new THREE.SphereGeometry(R * 0.995, 48, 24), mat(0x1d4ed8)))
        for (let lat = -60; lat <= 60; lat += 30) spin.add(line(Array.from({ length: 65 }, (_, i) => ll(lat, (i / 64) * 360, R * 1.002)), lat === 0 ? 0xfbbf24 : 0x93c5fd, lat === 0 ? 1 : 0.6))
        for (const t of [23.5, -23.5]) spin.add(line(Array.from({ length: 65 }, (_, i) => ll(t, (i / 64) * 360, R * 1.003)), 0xf97316, 0.9))
        for (let lon = 0; lon < 360; lon += 30) spin.add(line(Array.from({ length: 33 }, (_, i) => ll(-90 + (i / 32) * 180, lon, R * 1.002)), lon === 0 ? 0x22c55e : 0x93c5fd, lon === 0 ? 1 : 0.5))
        // India's box: 8°4'N–37°6'N, 68°7'E–97°25'E
        const box = [[8, 68], [8, 97.4], [37.1, 97.4], [37.1, 68], [8, 68]].flatMap(([a, b], i, arr) => (i ? Array.from({ length: 9 }, (_, k) => { const [a0, b0] = arr[i - 1]; return ll(a0 + ((a - a0) * k) / 8, b0 + ((b - b0) * k) / 8, R * 1.01) }) : []))
        spin.add(line(box, 0xf472b6))
        const pin = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 8), flat(0xef4444))
        pin.position.set(...ll(p.lat, p.lon, R * 1.02))
        spin.add(pin)
        root.add(label('Equator 0°', 0, -0.4, R + 1.2, { size: 0.4 }))
      } else if (mode === 1) {
        // cut-away: draw 3/4 of each shell so the inside shows
        LAYERS.forEach(([name, r, color], i) => {
          spin.add(new THREE.Mesh(new THREE.SphereGeometry(r, 48, 24, 0, Math.PI * 1.5), mat(color, { side: THREE.DoubleSide })))
          // labels sit OUTSIDE the globe (in root, so they don't spin), one per row, with a coloured dot
          const lab = label(name, 7.2, 2.4 - i * 1.1, 0, { size: 0.36 })
          const dot = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 8), flat(color))
          dot.position.set(4.9, 2.4 - i * 1.1, 0)
          root.add(lab, dot)
        })
        spin.rotation.y = Math.PI * 0.95 // turn the open (cut) quarter towards the camera
      } else {
        spin.add(new THREE.Mesh(new THREE.SphereGeometry(R, 48, 24), mat(0x2563eb)))
        AIR.forEach(([name, r, color], i) => {
          spin.add(new THREE.Mesh(new THREE.SphereGeometry(r, 48, 24, 0, Math.PI * 1.4), mat(color, { transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false })))
          // label beside the layer's edge (right side), lowest layer at the bottom — like a textbook diagram
          root.add(label(name, r + 2.6, -1.8 + i * 1.05, 0, { size: 0.32 }))
        })
      }
    }
    build(initial)

    return {
      // interior view stays still (cut side facing you); grid and atmosphere spin slowly
      update(dt) { if (spin && Math.round(p.mode) !== 1) spin.rotation.y += dt * 0.15 * p.speed },
      setParams: build,
      reset() { build(p) },
      readouts() {
        const mode = Math.round(p.mode)
        if (mode === 0) {
          const ns = p.lat >= 0 ? 'N' : 'S', ew = p.lon >= 0 ? 'E' : 'W'
          const zone = Math.abs(p.lat) <= 23.5 ? 'Torrid (hot) zone' : Math.abs(p.lat) <= 66.5 ? 'Temperate zone' : 'Frigid (cold) zone'
          const inIndia = p.lat >= 8 && p.lat <= 37.1 && p.lon >= 68 && p.lon <= 97.4
          return [['Pin at', `${fmt(Math.abs(p.lat), 1)}° ${ns}, ${fmt(Math.abs(p.lon), 1)}° ${ew}`], ['Heat zone', zone], ['Inside India\'s box?', inIndia ? 'Yes' : 'No'], ['Local time vs GMT', `${p.lon >= 0 ? '+' : '−'}${fmt(Math.abs(p.lon) / 15, 1)} h (15° = 1 hour)`]]
        }
        if (mode === 1) return LAYERS.slice().reverse().map(([n, , , t]) => [n, t])
        return AIR.map(([n, , , t]) => [n, t])
      },
      get legend() { return Math.round(p.mode) === 0 ? [['#fbbf24', 'Equator'], ['#f97316', 'Tropics (23.5°)'], ['#22c55e', 'Prime meridian'], ['#f472b6', "India's lat–long box"]] : [] },
    }
  },
}
