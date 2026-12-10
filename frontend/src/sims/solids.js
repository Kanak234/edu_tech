// solids.js — 3D shapes for mensuration: cube, cuboid, cylinder, cone, sphere, hemisphere.
// Sliders change the size; the shape turns slowly with its edges drawn, and the readouts show the
// formula AND the number for surface area and volume.
// VISUAL MEMORY: "surface area = the skin you paint, volume = how many unit cubes fit inside".
// Topics: Perimeter and Area (6), Mensuration (8), Surface Areas and Volumes (9),
//         Areas and Volumes of Combined Solids (10), Units and Measurement (11).
import * as THREE from 'three'
import { fmt } from './common.js'
import { clear, label, mat } from './kit.js'

const NAMES = ['Cube', 'Cuboid', 'Cylinder', 'Cone', 'Sphere', 'Hemisphere']

export default {
  create({ scene, camera, controls }, initial) {
    const root = new THREE.Group()
    scene.add(root)
    camera.position.set(9, 7, 13)
    controls.target.set(0, 0, 0)
    let p, body

    function build(params) {
      p = { ...params }
      clear(root)
      const kind = Math.round(p.shape)
      const a = p.size, h = p.height
      let geo
      if (kind === 0) geo = new THREE.BoxGeometry(a, a, a)
      else if (kind === 1) geo = new THREE.BoxGeometry(a * 1.6, h, a)
      else if (kind === 2) geo = new THREE.CylinderGeometry(a / 2, a / 2, h, 48)
      else if (kind === 3) geo = new THREE.ConeGeometry(a / 2, h, 48)
      else if (kind === 4) geo = new THREE.SphereGeometry(a / 2, 48, 24)
      else geo = new THREE.SphereGeometry(a / 2, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2)
      body = new THREE.Mesh(geo, mat(0x22c55e, { transparent: true, opacity: 0.55 }))
      body.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo, 20), new THREE.LineBasicMaterial({ color: 0xffffff })))
      root.add(body)
      // a 1×1×1 unit cube next to it — "volume = how many of these fit inside"
      const unit = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mat(0xf59e0b))
      unit.position.set(Math.max(a, 3) + 1.5, -1.5, 0)
      root.add(unit, label('1 unit³', unit.position.x, -0.3, 0, { size: 0.4 }), label(NAMES[kind], 0, Math.max(a, h) / 2 + 1.5, 0, { size: 0.7 }))
    }
    build(initial)

    return {
      update(dt) { if (body) body.rotation.y += dt * 0.4 },
      setParams: build,
      reset() { build(p) },
      readouts() {
        const kind = Math.round(p.shape)
        const a = p.size, h = p.height, r = a / 2, l = Math.hypot(r, h), L = a * 1.6
        const rows = {
          0: [['Surface area = 6a²', 6 * a * a], ['Volume = a³', a ** 3]],
          1: [['Surface area = 2(lb + bh + hl)', 2 * (L * a + a * h + h * L)], ['Volume = l × b × h', L * a * h]],
          2: [['Curved SA = 2πrh', 2 * Math.PI * r * h], ['Total SA = 2πr(r + h)', 2 * Math.PI * r * (r + h)], ['Volume = πr²h', Math.PI * r * r * h]],
          3: [['Slant l = √(r² + h²)', l], ['Curved SA = πrl', Math.PI * r * l], ['Volume = ⅓πr²h', (Math.PI * r * r * h) / 3]],
          4: [['Surface area = 4πr²', 4 * Math.PI * r * r], ['Volume = ⁴⁄₃πr³', (4 / 3) * Math.PI * r ** 3]],
          5: [['Total SA = 3πr²', 3 * Math.PI * r * r], ['Volume = ⅔πr³', (2 / 3) * Math.PI * r ** 3]],
        }[kind]
        return [['Shape', NAMES[kind]], ...rows.map(([k, v]) => [k, `${fmt(v, 2)}`])]
      },
      legend: [['#22c55e', 'the solid'], ['#f59e0b', '1 unit cube (for volume)']],
    }
  },
}
