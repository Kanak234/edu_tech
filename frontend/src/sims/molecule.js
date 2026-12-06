// molecule.js — VSEPR molecule shapes (Class 11 chemical bonding).
// Each molecule = a central atom + bonded atoms placed in the real 3D directions, plus
// translucent lone-pair lobes. Lone pairs push bonds closer (H₂O 104.5°, NH₃ 107° < 109.5°).
import * as THREE from 'three'
import { disposeObject, makeLabel } from './common.js'

const C = { H: 0xf8fafc, O: 0xef4444, C: 0x404040, N: 0x3b82f6, B: 0xfca5a5, F: 0x84cc16, P: 0xf97316, Cl: 0x22c55e, S: 0xfacc15 }
const R = { H: 0.35, O: 0.6, C: 0.65, N: 0.6, B: 0.6, F: 0.5, P: 0.75, Cl: 0.65, S: 0.75 }
const deg = (d) => (d * Math.PI) / 180

// NH₃: three bonds at 107° → polar angle θ from the downward axis (see derivation in docs)
const thetaNH3 = Math.acos(Math.sqrt((Math.cos(deg(107)) + 0.5) / 1.5))
const tri = (theta, y = -1) => [0, 120, 240].map((a) => [Math.sin(theta) * Math.cos(deg(a)), y * Math.cos(theta), Math.sin(theta) * Math.sin(deg(a))])

const MOLECULES = [
  { name: 'Hydrogen H₂', center: 'H', ligand: 'H', dirs: [[1, 0, 0]], lone: [], shape: 'Linear', angle: '—', hyb: 'σ bond (1s–1s)' },
  { name: 'Water H₂O', center: 'O', ligand: 'H', dirs: [[Math.sin(deg(52.25)), -Math.cos(deg(52.25)), 0], [-Math.sin(deg(52.25)), -Math.cos(deg(52.25)), 0]],
    lone: [[0, 0.6, 0.8], [0, 0.6, -0.8]], shape: 'Bent (V-shape)', angle: '104.5°', hyb: 'sp³' },
  { name: 'Carbon dioxide CO₂', center: 'C', ligand: 'O', dirs: [[1, 0, 0], [-1, 0, 0]], lone: [], shape: 'Linear', angle: '180°', hyb: 'sp' },
  { name: 'Ammonia NH₃', center: 'N', ligand: 'H', dirs: tri(thetaNH3), lone: [[0, 1, 0]], shape: 'Trigonal pyramidal', angle: '107°', hyb: 'sp³' },
  { name: 'Methane CH₄', center: 'C', ligand: 'H', dirs: [[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]], lone: [], shape: 'Tetrahedral', angle: '109.5°', hyb: 'sp³' },
  { name: 'Boron trifluoride BF₃', center: 'B', ligand: 'F', dirs: tri(deg(90), 0), lone: [], shape: 'Trigonal planar', angle: '120°', hyb: 'sp²' },
  { name: 'Phosphorus pentachloride PCl₅', center: 'P', ligand: 'Cl', dirs: [[0, 1, 0], [0, -1, 0], ...tri(deg(90), 0)], lone: [], shape: 'Trigonal bipyramidal', angle: '90° & 120°', hyb: 'sp³d' },
  { name: 'Sulphur hexafluoride SF₆', center: 'S', ligand: 'F', dirs: [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]], lone: [], shape: 'Octahedral', angle: '90°', hyb: 'sp³d²' },
]

export default {
  create({ scene, camera, controls }, initial) {
    const root = new THREE.Group()
    scene.add(root)
    camera.position.set(0, 2, 9)
    controls.target.set(0, 0, 0)

    let mol = null
    let p, current
    function build(params) {
      const idx = Math.round(params.molecule)
      p = { ...params }
      if (mol && idx === current) return
      current = idx
      if (mol) disposeObject(mol)
      mol = new THREE.Group()
      root.add(mol)
      const m = MOLECULES[idx]
      const BOND = 2.2
      const center = new THREE.Mesh(new THREE.SphereGeometry(R[m.center], 32, 16), new THREE.MeshStandardMaterial({ color: C[m.center], roughness: 0.35 }))
      mol.add(center)
      const cl = makeLabel(m.center, { size: 0.45, bg: null, color: '#ffffff' })
      cl.position.set(0, R[m.center] + 0.35, 0)
      mol.add(cl)
      m.dirs.forEach((d) => {
        const dir = new THREE.Vector3(...d).normalize()
        const end = dir.clone().multiplyScalar(BOND)
        const atom = new THREE.Mesh(new THREE.SphereGeometry(R[m.ligand], 32, 16), new THREE.MeshStandardMaterial({ color: C[m.ligand], roughness: 0.35 }))
        atom.position.copy(end)
        // bond = cylinder from centre to atom
        const bond = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, BOND, 12), new THREE.MeshStandardMaterial({ color: 0xcbd5e1 }))
        bond.position.copy(end.clone().multiplyScalar(0.5))
        bond.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir)
        const lab = makeLabel(m.ligand, { size: 0.4, bg: null, color: '#0f172a' })
        lab.position.copy(end.clone().add(new THREE.Vector3(0, R[m.ligand] + 0.25, 0)))
        mol.add(bond, atom, lab)
        if (m.dirs.length === 2 && m.ligand === 'O') { // double bonds in CO₂
          const b2 = bond.clone()
          b2.position.add(new THREE.Vector3(0, 0.22, 0))
          mol.add(b2)
        }
      })
      m.lone.forEach((d) => {
        const dir = new THREE.Vector3(...d).normalize()
        const lobe = new THREE.Mesh(
          new THREE.SphereGeometry(0.55, 24, 12),
          new THREE.MeshStandardMaterial({ color: 0xa78bfa, transparent: true, opacity: 0.35 }),
        )
        lobe.scale.set(0.7, 1.3, 0.7)
        lobe.position.copy(dir.clone().multiplyScalar(1.3))
        lobe.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir)
        mol.add(lobe)
      })
    }
    build(initial)

    return {
      update(dt) { if (mol) mol.rotation.y += dt * p.spin * 0.8 },
      setParams: build,
      reset() { if (mol) mol.rotation.set(0, 0, 0) },
      readouts() {
        const m = MOLECULES[current]
        return [
          ['Molecule', m.name],
          ['Shape', m.shape],
          ['Bond angle', m.angle],
          ['Lone pairs on centre', `${m.lone.length}`],
          ['Hybridisation', m.hyb],
        ]
      },
      legend: [['#a78bfa', 'lone pair'], ['#ef4444', 'O'], ['#3b82f6', 'N'], ['#f8fafc', 'H']],
    }
  },
}
