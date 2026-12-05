// atom.js — Bohr model for elements Z = 1…20. Electrons fill shells as K=2, L=8, M=8, N=2
// (the simple school rule, correct for these 20 elements). Each shell orbits in its own tilted plane.
import * as THREE from 'three'
import { disposeObject, makeLabel, mulberry32 } from './common.js'

const ELEMENTS = [
  ['H', 'Hydrogen'], ['He', 'Helium'], ['Li', 'Lithium'], ['Be', 'Beryllium'], ['B', 'Boron'],
  ['C', 'Carbon'], ['N', 'Nitrogen'], ['O', 'Oxygen'], ['F', 'Fluorine'], ['Ne', 'Neon'],
  ['Na', 'Sodium'], ['Mg', 'Magnesium'], ['Al', 'Aluminium'], ['Si', 'Silicon'], ['P', 'Phosphorus'],
  ['S', 'Sulphur'], ['Cl', 'Chlorine'], ['Ar', 'Argon'], ['K', 'Potassium'], ['Ca', 'Calcium'],
]
// Typical neutron count of the most common isotope (for the nucleus picture).
const NEUTRONS = [0, 2, 4, 5, 6, 6, 7, 8, 10, 10, 12, 12, 14, 14, 16, 16, 18, 22, 20, 20]

export function shells(z) {
  const caps = [2, 8, 8, 2]
  const out = []
  let left = z
  for (const c of caps) {
    if (left <= 0) break
    out.push(Math.min(c, left))
    left -= c
  }
  return out
}

export default {
  create({ scene, camera, controls }, initial) {
    const root = new THREE.Group()
    scene.add(root)
    camera.position.set(0, 6, 22)
    controls.target.set(0, 0, 0)

    let dyn = null
    let p
    let orbits = []
    let title = null

    function build(params) {
      p = { ...params }
      if (dyn) disposeObject(dyn)
      dyn = new THREE.Group()
      root.add(dyn)
      orbits = []
      const z = Math.round(p.atomic_number)
      const rand = mulberry32(z * 97)

      // Nucleus: protons (red) + neutrons (grey) packed in a small ball
      const nucleons = z + NEUTRONS[z - 1]
      const nr = 0.35 + Math.cbrt(nucleons) * 0.28
      const pGeo = new THREE.SphereGeometry(0.28, 16, 8)
      const proton = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.4 })
      const neutron = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.5 })
      for (let i = 0; i < nucleons; i++) {
        const m = new THREE.Mesh(pGeo, i < z ? proton : neutron)
        const v = new THREE.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).normalize().multiplyScalar(rand() * nr)
        m.position.copy(v)
        dyn.add(m)
      }

      const eGeo = new THREE.SphereGeometry(0.22, 16, 8)
      const eMat = new THREE.MeshStandardMaterial({ color: 0x22d3ee, emissive: 0x0891b2 })
      shells(z).forEach((count, s) => {
        const radius = 2.6 + s * 2.4
        const plane = new THREE.Group()
        plane.rotation.set(s * 0.5, 0, s * 0.35) // tilt each shell differently for a 3D look
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(radius, 0.025, 8, 128),
          new THREE.MeshBasicMaterial({ color: 0x334155 }),
        )
        plane.add(ring)
        const electrons = []
        for (let i = 0; i < count; i++) {
          const e = new THREE.Mesh(eGeo, eMat)
          plane.add(e)
          electrons.push(e)
        }
        dyn.add(plane)
        orbits.push({ radius, electrons, phase: 0, speed: 1.6 / (s + 1) })
      })
      const [sym, name] = ELEMENTS[z - 1]
      title = makeLabel(`${name} (${sym})  Z = ${z}`, { size: 0.9 })
      title.position.set(0, 2.6 + shells(z).length * 2.4 + 1, 0)
      dyn.add(title)
    }
    build(initial)

    const place = () => orbits.forEach((o) => o.electrons.forEach((e, i) => {
      const a = o.phase + (i / o.electrons.length) * Math.PI * 2
      e.position.set(Math.cos(a) * o.radius, Math.sin(a) * o.radius, 0)
    }))
    place()

    return {
      update(dt) {
        orbits.forEach((o) => { o.phase += dt * o.speed * p.speed })
        place()
      },
      setParams: (params) => {
        if (Math.round(params.atomic_number) !== Math.round(p.atomic_number)) build(params)
        else p = { ...params }
        place()
      },
      reset() { orbits.forEach((o) => { o.phase = 0 }); place() },
      readouts() {
        const z = Math.round(p.atomic_number)
        const sh = shells(z)
        return [
          ['Element', `${ELEMENTS[z - 1][1]} (${ELEMENTS[z - 1][0]})`],
          ['Protons / Electrons', `${z} / ${z}`],
          ['Neutrons (common isotope)', `${NEUTRONS[z - 1]}`],
          ['Configuration', sh.join(', ')],
          ['Valence electrons', `${sh[sh.length - 1]}`],
        ]
      },
      legend: [['#ef4444', 'proton'], ['#94a3b8', 'neutron'], ['#22d3ee', 'electron']],
    }
  },
}
