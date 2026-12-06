// lens.js — Convex lens image formation (Class 10 / 12 optics).
// Lens formula (Cartesian sign convention): 1/v − 1/u = 1/f, magnification m = v/u.
// We draw the object arrow, two principal rays (parallel ray → through F, and the ray through
// the optical centre that goes straight), and the image where they meet. If the object is inside
// F the rays diverge, so the image is VIRTUAL — shown with dashed back-extensions.
import * as THREE from 'three'
import { disposeObject, fmt, makeLabel } from './common.js'

const S = 0.2 // horizontal: 1 cm = 0.2 scene units
const HS = 0.7 // vertical heights drawn 3.5× taller so small objects are visible (straight lines stay straight)

function arrow(x, h, color) {
  // A vertical arrow from the axis to height h (negative = pointing down).
  const g = new THREE.Group()
  const len = Math.abs(h) * HS
  if (len < 0.01) return g
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, len, 8), new THREE.MeshStandardMaterial({ color }))
  shaft.position.set(x * S, (h * HS) / 2, 0)
  const head = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.4, 16), new THREE.MeshStandardMaterial({ color }))
  head.position.set(x * S, h * HS, 0)
  if (h < 0) head.rotation.z = Math.PI
  g.add(shaft, head)
  return g
}

function line(points, color, dashed = false) {
  const geo = new THREE.BufferGeometry().setFromPoints(points.map(([x, y]) => new THREE.Vector3(x * S, y * HS, 0)))
  const mat = dashed
    ? new THREE.LineDashedMaterial({ color, dashSize: 0.25, gapSize: 0.18 })
    : new THREE.LineBasicMaterial({ color })
  const l = new THREE.Line(geo, mat)
  if (dashed) l.computeLineDistances()
  return l
}

export default {
  create({ scene, camera, controls }, initial) {
    const root = new THREE.Group()
    scene.add(root)
    camera.position.set(1, 0, 17)
    controls.target.set(0, 0, 0)

    // Static parts: principal axis + the lens itself (a squashed sphere looks like a biconvex lens)
    root.add(line([[-65, 0], [75, 0]], 0x475569))
    const lens = new THREE.Mesh(
      new THREE.SphereGeometry(1, 48, 24),
      new THREE.MeshPhysicalMaterial({ color: 0x93c5fd, transparent: true, opacity: 0.35, roughness: 0.05, transmission: 0.5 }),
    )
    lens.scale.set(0.3, 4.2, 2)
    root.add(lens)

    let dyn = null
    let p, v, m, info
    function build(params) {
      p = { ...params }
      if (dyn) disposeObject(dyn)
      dyn = new THREE.Group()
      root.add(dyn)
      const { focal_length: f, object_distance: u, object_height: h } = p

      // Focal points F and 2F on both sides
      for (const [x, t] of [[f, 'F'], [-f, 'F'], [2 * f, '2F'], [-2 * f, '2F']]) {
        const dot = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 8), new THREE.MeshBasicMaterial({ color: 0xfacc15 }))
        dot.position.set(x * S, 0, 0)
        const lab = makeLabel(t, { size: 0.45, color: '#fde68a', bg: null })
        lab.position.set(x * S, -0.45, 0)
        dyn.add(dot, lab)
      }

      dyn.add(arrow(-u, h, 0x22d3ee)) // object (cyan)
      const atInfinity = Math.abs(u - f) < 0.5
      const xEnd = 75
      const clipY = (x0, y0, slope) => { // stop a ray when it leaves the ±12 cm band
        const lim = 12
        let x = xEnd
        if (Math.abs(y0 + slope * (x - x0)) > lim) x = x0 + (Math.sign(slope) * lim - y0) / slope
        return [x, y0 + slope * (x - x0)]
      }
      // Ray 1: parallel to axis, then through F  (line through (0,h) and (f,0))
      dyn.add(line([[-u, h], [0, h]], 0xf43f5e))
      dyn.add(line([[0, h], clipY(0, h, -h / f)], 0xf43f5e))
      // Ray 2: through the optical centre, undeviated
      dyn.add(line([[-u, h], clipY(-u, h, -h / u)], 0xa3e635))

      if (atInfinity) {
        v = Infinity
        m = Infinity
        info = 'Image at infinity (rays parallel)'
      } else {
        v = (u * f) / (u - f) // Cartesian v: + real (right side), − virtual (left side)
        m = v / -u
        const hi = m * h
        if (v > 0) {
          dyn.add(arrow(v, hi, 0xf59e0b)) // real image (orange)
        } else {
          // Virtual image: draw dashed back-extensions of both refracted rays to the image point
          dyn.add(line([[0, h], [v, hi]], 0xf43f5e, true))
          dyn.add(line([[0, 0], [v, hi]], 0xa3e635, true))
          const img = arrow(v, hi, 0xf59e0b)
          img.traverse((o) => { if (o.material) { o.material.transparent = true; o.material.opacity = 0.55 } })
          dyn.add(img)
        }
        const size = Math.abs(m) > 1.02 ? 'magnified' : Math.abs(m) < 0.98 ? 'diminished' : 'same size'
        info = `${v > 0 ? 'Real, inverted' : 'Virtual, erect'}, ${size}`
      }
    }
    build(initial)

    return {
      update() { /* static diagram — the student changes it with the sliders */ },
      setParams: build,
      reset() { build(p) },
      readouts: () => [
        ['Image distance v', Number.isFinite(v) ? `${fmt(v, 1)} cm` : '∞'],
        ['Magnification m = v/u', Number.isFinite(m) ? fmt(m, 2) : '∞'],
        ['Nature of image', info],
        ['Power P = 1/f', `${fmt(100 / p.focal_length, 2)} D`],
      ],
      legend: [['#22d3ee', 'object'], ['#f59e0b', 'image'], ['#f43f5e', 'ray ∥ axis → F'], ['#a3e635', 'ray through centre']],
    }
  },
}
