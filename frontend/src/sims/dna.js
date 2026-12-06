// dna.js — DNA double helix (Class 10 heredity, Class 12 molecular basis of inheritance).
// Two sugar-phosphate backbones twist around each other (10.5 base pairs per turn, ~3.4 nm/turn).
// Rungs are base pairs: A–T (2 H-bonds) and G–C (3 H-bonds). The "unzip" slider pulls the strands
// apart from the top, like helicase does during replication.
import * as THREE from 'three'
import { disposeObject, mulberry32 } from './common.js'

const BASE = { A: 0xef4444, T: 0x3b82f6, G: 0x22c55e, C: 0xf59e0b }
const PAIR = { A: 'T', T: 'A', G: 'C', C: 'G' }
const RISE = 0.34 // units per base pair
const TWIST = (2 * Math.PI) / 10.5
const RADIUS = 1

export default {
  create({ scene, camera, controls }, initial) {
    const root = new THREE.Group()
    scene.add(root)
    camera.position.set(0, 0, 13)
    controls.target.set(0, 0, 0)

    let helix = null
    let p, seq, counts, pairs
    function build(params) {
      const n = Math.round(params.base_pairs)
      const rebuild = !p || n !== Math.round(p.base_pairs)
      p = { ...params }
      if (rebuild) {
        if (helix) disposeObject(helix)
        helix = new THREE.Group()
        root.add(helix)
        const rand = mulberry32(n * 7)
        seq = Array.from({ length: n }, () => 'ATGC'[Math.floor(rand() * 4)])
        counts = { A: 0, T: 0, G: 0, C: 0 }
        pairs = seq.map((b, i) => {
          counts[b]++
          counts[PAIR[b]]++
          const g = new THREE.Group()
          const s1 = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 8), new THREE.MeshStandardMaterial({ color: 0xcbd5e1 }))
          const s2 = s1.clone()
          const b1 = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, RADIUS, 8), new THREE.MeshStandardMaterial({ color: BASE[b] }))
          const b2 = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, RADIUS, 8), new THREE.MeshStandardMaterial({ color: BASE[PAIR[b]] }))
          b1.rotation.z = Math.PI / 2
          b2.rotation.z = Math.PI / 2
          g.add(s1, s2, b1, b2)
          helix.add(g)
          return { g, s1, s2, b1, b2, i }
        })
      }
      layout()
    }

    function layout() {
      const n = pairs.length
      const unzipCount = Math.round(p.unzip * n) // top pairs that are separated
      pairs.forEach(({ g, s1, s2, b1, b2, i }) => {
        const y = (n / 2 - i) * RISE
        g.position.set(0, y, 0)
        g.rotation.y = i * TWIST
        const open = i < unzipCount ? 1 + (unzipCount - i) * 0.12 : 0 // separated strands drift apart
        const r = RADIUS + open
        s1.position.set(r, 0, 0)
        s2.position.set(-r, 0, 0)
        // Each base sticks out from its own backbone; when open, the H-bond gap appears in the middle
        b1.position.set(r - RADIUS / 2, 0, 0)
        b2.position.set(-r + RADIUS / 2, 0, 0)
      })
    }
    build(initial)

    return {
      update(dt) { if (helix) helix.rotation.y += dt * p.spin * 0.6 },
      setParams: build,
      reset() { if (helix) helix.rotation.set(0, 0, 0) },
      readouts: () => [
        ['Base pairs', `${pairs.length}`],
        ['A = T', `${counts.A} = ${counts.T}`],
        ['G = C', `${counts.G} = ${counts.C}`],
        ['Helix turns (10.5 bp/turn)', (pairs.length / 10.5).toFixed(2)],
        ['Pairs unzipped', `${Math.round(p.unzip * pairs.length)}`],
        ['First strand 5′→3′', seq.slice(0, 12).join('') + (seq.length > 12 ? '…' : '')],
      ],
      legend: [['#ef4444', 'A'], ['#3b82f6', 'T'], ['#22c55e', 'G'], ['#f59e0b', 'C']],
    }
  },
}
