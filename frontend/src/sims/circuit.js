// circuit.js — Ohm's law (Class 10 / 12): battery + resistor + bulb in series.
// I = V / R_total, power in the bulb P = I²·R_bulb. Electrons (blue dots) drift around the loop
// with speed ∝ current, and the bulb glows brighter with more power. (Electrons move from − to +,
// opposite to conventional current — shown on purpose.)
import * as THREE from 'three'
import { fmt, makeLabel } from './common.js'

const R_BULB = 2 // Ω, fixed bulb resistance
const W = 10
const H = 6

// Point at distance s (0..1) along the rectangular loop
function loopPoint(t) {
  const per = 2 * (W + H)
  let d = ((t % 1) + 1) % 1 * per
  if (d < W) return [-W / 2 + d, H / 2]
  d -= W
  if (d < H) return [W / 2, H / 2 - d]
  d -= H
  if (d < W) return [W / 2 - d, -H / 2]
  d -= W
  return [-W / 2, -H / 2 + d]
}

export default {
  create({ scene, camera, controls }, initial) {
    const root = new THREE.Group()
    scene.add(root)
    camera.position.set(0, 2, 14)
    controls.target.set(0, 0, 0)

    // Wire loop
    const pts = [[-W / 2, H / 2], [W / 2, H / 2], [W / 2, -H / 2], [-W / 2, -H / 2], [-W / 2, H / 2]]
    root.add(new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(pts.map(([x, y]) => new THREE.Vector3(x, y, 0))),
      new THREE.LineBasicMaterial({ color: 0xf59e0b }),
    ))
    // Battery on the left side
    const battery = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 2, 24), new THREE.MeshStandardMaterial({ color: 0x334155 }))
    battery.position.set(-W / 2, 0, 0)
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 0.5, 24), new THREE.MeshStandardMaterial({ color: 0xef4444 }))
    cap.position.set(-W / 2, 0.85, 0)
    const bl = makeLabel('Battery (+ top)', { size: 0.4 })
    bl.position.set(-W / 2 - 2, 0, 0)
    // Resistor on top
    const resistor = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.6, 0.6), new THREE.MeshStandardMaterial({ color: 0x8b5cf6 }))
    resistor.position.set(0, H / 2, 0)
    const rl = makeLabel('Resistor R', { size: 0.4 })
    rl.position.set(0, H / 2 + 0.9, 0)
    // Bulb on the right side
    const bulbMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, emissive: 0xfacc15, emissiveIntensity: 0.2, transparent: true, opacity: 0.9 })
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.9, 32, 16), bulbMat)
    bulb.position.set(W / 2, 0, 0)
    const glow = new THREE.PointLight(0xfacc15, 0, 12)
    glow.position.copy(bulb.position)
    const bul = makeLabel('Bulb (2 Ω)', { size: 0.4 })
    bul.position.set(W / 2 + 1.9, 0, 0)
    root.add(battery, cap, bl, resistor, rl, bulb, glow, bul)

    // Electrons
    const N = 40
    const eGeo = new THREE.SphereGeometry(0.12, 10, 6)
    const eMat = new THREE.MeshBasicMaterial({ color: 0x60a5fa })
    const electrons = Array.from({ length: N }, (_, i) => {
      const e = new THREE.Mesh(eGeo, eMat)
      root.add(e)
      return { mesh: e, t: i / N }
    })

    let p, I, P
    function build(params) {
      p = { ...params }
      I = p.voltage / (p.resistance + R_BULB)
      P = I * I * R_BULB
      const brightness = Math.min(1, P / 18)
      bulbMat.emissiveIntensity = 0.15 + brightness * 2.5
      glow.intensity = brightness * 30
    }
    build(initial)

    return {
      update(dt) {
        // Electrons go anticlockwise here (− to +); speed ∝ current
        electrons.forEach((e) => {
          e.t -= dt * I * 0.05
          const [x, y] = loopPoint(e.t)
          e.mesh.position.set(x, y, 0.3)
        })
      },
      setParams: build,
      reset() { electrons.forEach((e, i) => { e.t = i / N }) },
      readouts: () => [
        ['Total resistance R + R_bulb', `${fmt(p.resistance + R_BULB, 1)} Ω`],
        ['Current I = V / R_total', `${fmt(I, 2)} A`],
        ['Voltage across bulb', `${fmt(I * R_BULB, 2)} V`],
        ['Power in bulb P = I²R', `${fmt(P, 2)} W`],
      ],
      legend: [['#60a5fa', 'electrons (− → +)'], ['#8b5cf6', 'resistor'], ['#facc15', 'bulb']],
    }
  },
}
