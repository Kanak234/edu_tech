// heart.js — Human heart and double circulation (Class 10 Life Processes, Class 11 Body Fluids).
// Four chambers: right atrium (RA), right ventricle (RV), left atrium (LA), left ventricle (LV).
// Blood dots travel the real route:
//   body → vena cava → RA → (tricuspid valve) → RV → pulmonary artery → LUNGS (picks up O₂, turns red)
//   → pulmonary vein → LA → (bicuspid / mitral valve) → LV → aorta → BODY (gives O₂, turns blue) → …
// That is "double circulation": blood passes through the heart TWICE in one full round.
// Chambers squeeze in the right order each beat: atria first (atrial systole), then ventricles
// (ventricular systole, "lub"), then all relax (diastole, "dub"). Heart rate changes the speed.
// Cardiac output = heart rate × stroke volume — shown live.
// FLOW: params {heart_rate, stroke_volume, view} -> update(dt) beats the chambers, moves the dots.
import * as THREE from 'three'
import { fmt, makeLabel } from './common.js'

const BLUE = new THREE.Color(0x3b82f6) // deoxygenated
const RED = new THREE.Color(0xef4444) // oxygenated

// The loop the blood follows (x, y) — a figure of eight: heart in the middle, lungs on top, body below.
// The "o2" value tells the colour: 0 = blue, 1 = red. Points are in order of travel.
const PATH = [
  // body → vena cava → right atrium (heart's right side is on the viewer's LEFT, like a textbook diagram)
  [-1.2, -5.2, 0], [-3.2, -4.6, 0], [-3.4, -2.2, 0], [-2.2, 1.0, 0], [-1.3, 0.9, 0], // into RA
  [-1.3, -0.9, 0], // RA → RV (tricuspid)
  [-0.5, 0.2, 0], [-0.6, 2.2, 0], [-2.4, 3.8, 0], [-3.6, 4.6, 0], // pulmonary artery → left lung
  [-2.8, 5.3, 0.5], [-1.2, 5.0, 1], // through lung capillaries: O₂ picked up
  [0.5, 4.6, 1], [2.6, 4.4, 1], [3.4, 3.8, 1], [2.2, 2.2, 1], [1.3, 0.9, 1], // pulmonary vein → LA
  [1.3, -0.9, 1], // LA → LV (bicuspid / mitral)
  [0.5, 0.2, 1], [0.4, 2.0, 1], [1.6, 2.8, 1], [3.6, 2.0, 1], [3.8, -2.6, 1], [2.4, -4.8, 1], // aorta → body
  [0.6, -5.6, 0.5], // body capillaries: O₂ given to the cells
]

function samplePath() {
  const pts = PATH.map(([x, y]) => new THREE.Vector3(x, y, 0))
  const curve = new THREE.CatmullRomCurve3(pts, true, 'centripetal')
  return curve
}

export default {
  create({ scene, camera, controls }, initial) {
    const root = new THREE.Group()
    scene.add(root)
    camera.position.set(0, 0, 15)
    controls.target.set(0, 0, 0)

    // ---- Chambers (soft, semi-transparent so the blood dots inside are visible)
    const chamber = (x, y, sx, sy, color, name) => {
      const m = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), new THREE.MeshStandardMaterial({ color, transparent: true, opacity: 0.55, roughness: 0.5 }))
      m.position.set(x, y, 0)
      m.userData.base = new THREE.Vector3(sx, sy, 0.9)
      m.scale.copy(m.userData.base)
      root.add(m)
      const l = makeLabel(name, { size: 0.36, color: '#f8fafc' })
      l.position.set(x * 1.9, y + (y > 0 ? 0.9 : -1.2), 1.2)
      root.add(l)
      return m
    }
    const RA = chamber(-1.3, 0.9, 0.95, 0.8, 0x1e40af, 'Right atrium')
    const RV = chamber(-1.1, -1.2, 1.05, 1.25, 0x1d4ed8, 'Right ventricle')
    const LA = chamber(1.3, 0.9, 0.95, 0.8, 0xb91c1c, 'Left atrium')
    const LV = chamber(1.1, -1.2, 1.15, 1.45, 0xdc2626, 'Left ventricle')
    // septum (wall that keeps oxygenated and deoxygenated blood apart)
    const septum = new THREE.Mesh(new THREE.BoxGeometry(0.16, 3.6, 0.9), new THREE.MeshStandardMaterial({ color: 0xfda4af }))
    septum.position.set(0, -0.2, 0)
    root.add(septum)
    // lungs and body
    const lungMat = new THREE.MeshStandardMaterial({ color: 0xf9a8d4, transparent: true, opacity: 0.35, depthWrite: false })
    const lungL = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), lungMat)
    lungL.scale.set(1.6, 1.0, 0.6); lungL.position.set(-2.6, 4.9, -0.2)
    const lungR = lungL.clone(); lungR.position.set(2.6, 4.6, -0.2)
    root.add(lungL, lungR)
    const lungLabel = makeLabel('Lungs: blood picks up O₂, gives CO₂', { size: 0.36, color: '#fbcfe8' })
    lungLabel.position.set(0, 6.3, 0)
    root.add(lungLabel)
    const bodyBox = new THREE.Mesh(new THREE.BoxGeometry(5.5, 1.1, 0.6), new THREE.MeshStandardMaterial({ color: 0x92400e, transparent: true, opacity: 0.3, depthWrite: false }))
    bodyBox.position.set(0.4, -5.4, -0.2)
    root.add(bodyBox)
    const bodyLabel = makeLabel('Body cells: blood gives O₂, takes CO₂', { size: 0.36, color: '#fde68a' })
    bodyLabel.position.set(0.4, -6.4, 0)
    root.add(bodyLabel)
    // vessel tube along the whole path
    const curve = samplePath()
    const vessel = new THREE.Mesh(new THREE.TubeGeometry(curve, 300, 0.09, 8, true), new THREE.MeshStandardMaterial({ color: 0x7f1d1d, transparent: true, opacity: 0.35 }))
    root.add(vessel)

    // ---- Blood cells: dots spaced along the loop; colour from the PATH oxygen values
    const N = 70
    const dots = []
    for (let i = 0; i < N; i++) {
      const d = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x000000 }))
      d.position.z = 0.2
      root.add(d)
      dots.push({ mesh: d, u: i / N })
    }
    // oxygen level at a point: take it from the nearest PATH point (0 = blue … 1 = red).
    // (getPointAt() moves by arc length, so we look up by position, not by index.)
    const o2Near = (pt) => {
      let best = 0
      let bd = Infinity
      PATH.forEach(([x, y], i) => { const d = (x - pt.x) ** 2 + (y - pt.y) ** 2; if (d < bd) { bd = d; best = i } })
      return PATH[best][2]
    }
    let p, beatT
    function build(params) {
      p = { ...params }
      beatT = 0
    }
    build(initial)
    let phaseName = 'Diastole'
    let soundText = ''

    return {
      update(dt) {
        const period = 60 / p.heart_rate // seconds per beat
        // show at real speed up to 90 bpm; faster rates are slowed a little so they stay visible
        beatT = (beatT + dt / Math.max(period, 0.45)) % 1
        // timeline of one beat: 0–0.15 atrial systole, 0.15–0.45 ventricular systole, 0.45–1 diastole
        const atr = beatT < 0.15 ? Math.sin((beatT / 0.15) * Math.PI) : 0
        const ven = beatT >= 0.15 && beatT < 0.45 ? Math.sin(((beatT - 0.15) / 0.3) * Math.PI) : 0
        const sq = (m, k) => m.scale.set(m.userData.base.x * (1 - 0.22 * k), m.userData.base.y * (1 - 0.22 * k), m.userData.base.z * (1 - 0.15 * k))
        sq(RA, atr); sq(LA, atr)
        const sv = 0.6 + 0.4 * (p.stroke_volume / 120) // bigger stroke volume → bigger squeeze
        sq(RV, ven * sv); sq(LV, ven * sv)
        phaseName = beatT < 0.15 ? 'Atrial systole (atria squeeze)' : beatT < 0.45 ? 'Ventricular systole (ventricles squeeze)' : 'Diastole (heart relaxes, fills)'
        soundText = beatT >= 0.15 && beatT < 0.2 ? 'LUB' : beatT >= 0.45 && beatT < 0.5 ? 'DUB' : ''
        // blood speed: faster when ventricles push; overall ∝ cardiac output
        const co = p.heart_rate * p.stroke_volume // mL/min
        const flow = (co / 5000) * 0.07 * (0.4 + 1.6 * ven)
        dots.forEach((d) => {
          d.u = (d.u + flow * dt) % 1
          const pt = curve.getPointAt(d.u)
          d.mesh.position.set(pt.x, pt.y, 0.25)
          // smooth colour change instead of a jump
          d.mesh.material.color.lerp(o2Near(pt) > 0.5 ? RED : BLUE, Math.min(1, dt * 6))
        })
      },
      setParams: build,
      reset() { build(p) },
      readouts() {
        const co = (p.heart_rate * p.stroke_volume) / 1000
        return [
          ['Heart rate', `${fmt(p.heart_rate, 0)} beats/min`],
          ['One beat lasts', `${fmt(60 / p.heart_rate, 2)} s`],
          ['Cardiac output = HR × SV', `${fmt(co, 1)} L/min`],
          ['Phase now', phaseName],
          ['Heart sound', soundText || '—'],
          ['Note', p.heart_rate > 100 ? 'Above 100 bpm = fast (exercise, fever)' : p.heart_rate < 60 ? 'Below 60 bpm = slow (athletes at rest)' : 'Normal resting range (60–100 bpm)'],
        ]
      },
      legend: [['#3b82f6', 'deoxygenated blood'], ['#ef4444', 'oxygenated blood'], ['#fda4af', 'septum'], ['#f9a8d4', 'lungs']],
    }
  },
}
