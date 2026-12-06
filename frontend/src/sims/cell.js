// cell.js — Plant vs animal cell (Class 8 / 9 "Cell: the fundamental unit of life").
// A cut-open 3D cell with labelled organelles. Plant cell adds: cell wall, chloroplasts,
// one big central vacuole; animal cell has small vacuoles, lysosomes and centrioles.
import * as THREE from 'three'
import { disposeObject, makeLabel, mulberry32 } from './common.js'

const ORGANELLES = {
  Nucleus: 'Control centre; holds DNA',
  Mitochondria: 'Powerhouse; makes energy (ATP)',
  'Endoplasmic reticulum': 'Makes and transports proteins/lipids',
  'Golgi body': 'Packs and dispatches materials',
  Ribosomes: 'Make proteins',
  Vacuole: 'Stores water and food',
  Chloroplast: 'Photosynthesis (plants only)',
  'Cell wall': 'Rigid outer layer (plants only)',
  Lysosome: 'Suicide bag; digests waste (animals)',
  'Cell membrane': 'Controls what enters and leaves',
}

export default {
  create({ scene, camera, controls }, initial) {
    const root = new THREE.Group()
    scene.add(root)
    camera.position.set(0, 4, 13)
    controls.target.set(0, 0, 0)

    let cell = null
    let p, type, present
    function std(color, extra = {}) { return new THREE.MeshStandardMaterial({ color, roughness: 0.5, ...extra }) }
    function label(text, pos) {
      const l = makeLabel(text, { size: 0.38 })
      l.position.copy(pos)
      cell.add(l)
    }

    function build(params) {
      const t = Math.round(params.cell_type)
      p = { ...params }
      if (cell && t === type) return
      type = t
      if (cell) disposeObject(cell)
      cell = new THREE.Group()
      root.add(cell)
      const plant = t === 1
      const rand = mulberry32(plant ? 5 : 3)
      present = ['Cell membrane', 'Nucleus', 'Mitochondria', 'Endoplasmic reticulum', 'Golgi body', 'Ribosomes', 'Vacuole']

      // Outer shape: plant = boxy with a thick green wall, animal = round membrane (cut open: back half only)
      if (plant) {
        const wall = new THREE.Mesh(new THREE.BoxGeometry(9, 6, 6), std(0x4d7c0f, { transparent: true, opacity: 0.18, side: THREE.DoubleSide }))
        const edges = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(9, 6, 6)), new THREE.LineBasicMaterial({ color: 0x84cc16 }))
        cell.add(wall, edges)
        label('Cell wall', new THREE.Vector3(-4.5, 3.6, 0))
        present.push('Cell wall', 'Chloroplast')
      } else {
        const mem = new THREE.Mesh(
          new THREE.SphereGeometry(4.2, 48, 24, Math.PI, Math.PI), // back half only = cut-open view
          std(0xf9a8d4, { transparent: true, opacity: 0.22, side: THREE.DoubleSide }),
        )
        mem.scale.set(1.15, 0.85, 0.85)
        cell.add(mem)
        label('Cell membrane', new THREE.Vector3(-4.4, 3.2, 0))
        present.push('Lysosome')
      }

      // Nucleus with nucleolus
      const nucleus = new THREE.Mesh(new THREE.SphereGeometry(1.2, 32, 16), std(0x7c3aed, { transparent: true, opacity: 0.85 }))
      nucleus.position.set(plant ? 2.2 : 0, 0.3, 0)
      const nucleolus = new THREE.Mesh(new THREE.SphereGeometry(0.45, 16, 8), std(0x3b0764))
      nucleolus.position.copy(nucleus.position)
      cell.add(nucleus, nucleolus)
      label('Nucleus', nucleus.position.clone().add(new THREE.Vector3(0, 1.6, 0)))

      // Vacuole: one big (plant) or a few small (animal)
      if (plant) {
        const vac = new THREE.Mesh(new THREE.SphereGeometry(1.9, 32, 16), std(0x7dd3fc, { transparent: true, opacity: 0.45 }))
        vac.scale.set(1.2, 1, 1)
        vac.position.set(-1.6, -0.2, 0)
        cell.add(vac)
        label('Vacuole (large)', new THREE.Vector3(-1.6, 2.2, 0))
      } else {
        for (let i = 0; i < 3; i++) {
          const v = new THREE.Mesh(new THREE.SphereGeometry(0.35, 16, 8), std(0x7dd3fc, { transparent: true, opacity: 0.6 }))
          v.position.set(-2.5 + i * 0.6, -1.6, 0.8)
          cell.add(v)
        }
        label('Vacuoles (small)', new THREE.Vector3(-1.9, -2.4, 0.8))
        for (let i = 0; i < 4; i++) {
          const l = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 8), std(0xfb7185))
          l.position.set(2 + rand() * 1.2, -1 - rand(), rand() * 1.2 - 0.6)
          cell.add(l)
        }
        label('Lysosome', new THREE.Vector3(2.8, -2.2, 0))
      }

      // Mitochondria (capsules)
      for (let i = 0; i < 4; i++) {
        const m = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.7, 6, 12), std(0xf97316))
        m.position.set(-2.8 + rand() * 5.5, 1.6 - rand() * 3.4, rand() * 1.6 - 0.8)
        m.rotation.set(rand() * 3, rand() * 3, rand() * 3)
        cell.add(m)
        if (i === 0) label('Mitochondria', m.position.clone().add(new THREE.Vector3(0, 0.7, 0)))
      }
      // Chloroplasts (plant)
      if (plant) {
        for (let i = 0; i < 6; i++) {
          const c = new THREE.Mesh(new THREE.SphereGeometry(0.4, 16, 8), std(0x16a34a))
          c.scale.set(1.5, 0.6, 0.8)
          c.position.set(-4 + rand() * 8, -2.6 + rand() * 0.6 + (i % 2) * 4.6, rand() * 3 - 1.5)
          cell.add(c)
          if (i === 0) label('Chloroplast', c.position.clone().add(new THREE.Vector3(0, 0.7, 0)))
        }
      }
      // Rough ER (folded torus arcs) around the nucleus
      for (let i = 0; i < 3; i++) {
        const er = new THREE.Mesh(new THREE.TorusGeometry(1.6 + i * 0.3, 0.06, 8, 48, Math.PI * 0.9), std(0x38bdf8))
        er.position.copy(nucleus.position)
        er.rotation.z = Math.PI * 0.55
        cell.add(er)
      }
      label('Endoplasmic reticulum', nucleus.position.clone().add(new THREE.Vector3(1.2, -1.9, 0)))
      // Golgi (stacked flat discs)
      for (let i = 0; i < 4; i++) {
        const g = new THREE.Mesh(new THREE.CylinderGeometry(0.75 - i * 0.08, 0.75 - i * 0.08, 0.08, 24), std(0xfacc15))
        g.position.set(plant ? 0.6 : -2, 1.5 + i * 0.16, 1)
        cell.add(g)
      }
      label('Golgi body', new THREE.Vector3(plant ? 0.6 : -2, 2.5, 1))
      // Ribosomes (tiny dots)
      const ribGeo = new THREE.SphereGeometry(0.06, 6, 4)
      const ribMat = std(0x1e293b)
      for (let i = 0; i < 80; i++) {
        const r = new THREE.Mesh(ribGeo, ribMat)
        r.position.set(-3.5 + rand() * 7, -2.4 + rand() * 4.8, rand() * 2.4 - 1.2)
        cell.add(r)
      }
    }
    build(initial)

    return {
      update() { if (cell) cell.rotation.y = Math.sin(performance.now() / 4000) * 0.5 * p.spin }, // gentle sway, front stays open
      setParams: build,
      reset() { if (cell) cell.rotation.set(0, 0, 0) },
      readouts() {
        const plant = type === 1
        return [
          ['Cell type', plant ? 'Plant cell' : 'Animal cell'],
          ['Cell wall', plant ? 'Yes (cellulose)' : 'No'],
          ['Chloroplasts', plant ? 'Yes — photosynthesis' : 'No'],
          ['Vacuole', plant ? 'One large central' : 'Few, small'],
          ...present.slice(1, 4).map((o) => [o, ORGANELLES[o]]),
        ]
      },
      legend: [['#7c3aed', 'nucleus'], ['#f97316', 'mitochondria'], ['#16a34a', 'chloroplast'], ['#7dd3fc', 'vacuole']],
    }
  },
}
