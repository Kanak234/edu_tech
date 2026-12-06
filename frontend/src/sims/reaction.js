// reaction.js — Periodic Table reaction lab (Class 8–10 Chemistry).
// The student picks two elements on the periodic table (PeriodicPicker.jsx). chem.js works out
// what happens; this file ANIMATES it with real atom counts from the balanced equation:
//   phase 1  reactants float on the left/right (diatomic gases shown as pairs: O₂, Cl₂ …)
//   phase 2  atoms move to the middle; for IONIC bonds yellow electrons jump from metal to non-metal
//   phase 3  product molecules/ion pairs sit together, the equation glows
// If there is no reaction (noble gas, two metals) the atoms come close and bounce back.
// FLOW: SimLab params {element_a, element_b, speed} -> create()/build() -> update(dt) every frame.
import * as THREE from 'three'
import { makeLabel } from './common.js'
import { BY_Z, react } from './chem.js'

const MAX_ATOMS = 14 // keep the scene readable on phones

function atomMesh(el, r) {
  const m = new THREE.Mesh(
    new THREE.SphereGeometry(r, 28, 18),
    new THREE.MeshStandardMaterial({ color: el.color, roughness: 0.35, metalness: el.kind === 'metal' ? 0.5 : 0.1 }),
  )
  const tag = makeLabel(el.sym, { size: 0.55, bg: null, color: '#0b1020' })
  tag.position.z = r + 0.05
  m.add(tag)
  return m
}

const ease = (x) => (x < 0 ? 0 : x > 1 ? 1 : x * x * (3 - 2 * x)) // smooth 0→1

export default {
  create({ scene, camera, controls }, initial) {
    const root = new THREE.Group()
    scene.add(root)
    camera.position.set(0, 0.8, 13)
    controls.target.set(0, 0, 0)

    let world, info, p, t, atoms, electrons, eqLabel, result
    function clear() {
      if (world) {
        world.traverse((o) => { o.geometry?.dispose?.(); o.material?.map?.dispose?.(); o.material?.dispose?.() })
        root.remove(world)
      }
    }

    function build(params) {
      p = { ...params }
      clear()
      world = new THREE.Group()
      root.add(world)
      t = 0
      result = react(Math.round(p.element_a), Math.round(p.element_b))
      atoms = []
      electrons = []
      const A = result.A
      const B = result.B
      const rA = 0.75
      const rB = 0.75

      if (result.ok && result.coeffs) {
        // ---- real counts from the balanced equation, e.g. 2Na + Cl₂ → 2NaCl
        let { a, b, c, dA, dB } = result.coeffs
        const nA = a * dA
        const nB = b * dB
        let scale = 1
        if (nA + nB > MAX_ATOMS) scale = MAX_ATOMS / (nA + nB) // very big equations: show fewer, say so
        const showC = Math.max(1, Math.round(c * scale))
        const x = result.parts[0][1]
        const y = result.parts[1] ? result.parts[1][1] : 0
        // product slots: molecule k sits in a row in the middle; its atoms around its centre
        const prodCentres = []
        for (let k = 0; k < showC; k++) prodCentres.push(new THREE.Vector3((k - (showC - 1) / 2) * (x + y > 2 ? 4.4 : 3.2), -0.5, 0)) // space so molecules don't touch
        const place = (el, count, side, r, diatomic) => {
          for (let i = 0; i < count; i++) {
            const mesh = atomMesh(el, r)
            const pair = diatomic ? Math.floor(i / 2) : i
            const start = new THREE.Vector3(side * (4.5 + (pair % 3) * 1.6), 2.8 - Math.floor(pair / 3) * 1.7, 0)
            if (diatomic) start.x += (i % 2 ? 0.45 : -0.45) * side
            mesh.position.copy(start)
            world.add(mesh)
            atoms.push({ mesh, start, el, idx: i })
          }
        }
        const isTwin = !result.parts[1] // H + H → H₂
        if (isTwin) {
          place(A, 2, -1, rA, false)
          atoms[1].start.x = 4.5
          atoms[1].mesh.position.copy(atoms[1].start)
          atoms[0].end = new THREE.Vector3(-0.5, -0.5, 0)
          atoms[1].end = new THREE.Vector3(0.5, -0.5, 0)
        } else {
          place(A, showC * x, -1, rA, dA === 2)
          place(B, showC * y, 1, rB, dB === 2)
          // targets: molecule k gets x atoms of A and y atoms of B arranged in a ring
          let ia = 0
          let ib = 0
          prodCentres.forEach((cen) => {
            const ring = x + y
            for (let j = 0; j < ring; j++) {
              const ang = (j / ring) * Math.PI * 2 + Math.PI / 2
              const rad = ring === 2 ? 0.75 : 1.25
              const pos = cen.clone().add(new THREE.Vector3(Math.cos(ang) * rad, Math.sin(ang) * rad, 0))
              const list = j < x ? atoms.filter((q) => q.el === A) : atoms.filter((q) => q.el === B)
              const target = j < x ? list[ia++] : list[ib++]
              if (target) target.end = pos
            }
          })
          // electrons for ionic bonds: one yellow dot per transferred electron (per molecule shown)
          if (result.ionic) {
            const metalAtoms = atoms.filter((q) => q.el === A)
            const nonMetalAtoms = atoms.filter((q) => q.el === B)
            metalAtoms.forEach((ma, i) => {
              for (let e = 0; e < A.valency; e++) {
                const dot = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 8), new THREE.MeshBasicMaterial({ color: 0xfacc15 }))
                world.add(dot)
                electrons.push({ dot, from: ma, to: nonMetalAtoms[(i * A.valency + e) % nonMetalAtoms.length], k: e })
              }
            })
          }
        }
        if (showC < c) {
          const note = makeLabel(`(showing ${showC} of ${c} molecules)`, { size: 0.4, color: '#94a3b8' })
          note.position.set(0, -4.6, 0)
          world.add(note)
        }
      } else {
        // ---- no reaction: one atom each side, they approach and bounce back
        const a1 = atomMesh(A, rA)
        const b1 = atomMesh(B, rB)
        atoms.push({ mesh: a1, start: new THREE.Vector3(-4, 0, 0), end: new THREE.Vector3(-1.1, 0, 0), el: A, bounce: true })
        atoms.push({ mesh: b1, start: new THREE.Vector3(4, 0, 0), end: new THREE.Vector3(1.1, 0, 0), el: B, bounce: true })
        world.add(a1, b1)
        if (A.kind === 'noble' || B.kind === 'noble') {
          // full outer shell drawn as a ring of 8 (or 2 for He) electrons
          const n = A.kind === 'noble' ? A : B
          const host = n === A ? a1 : b1
          const k = n.sym === 'He' ? 2 : 8
          for (let i = 0; i < k; i++) {
            const d = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), new THREE.MeshBasicMaterial({ color: 0x67e8f9 }))
            const ang = (i / k) * Math.PI * 2
            d.position.set(Math.cos(ang) * 0.95, Math.sin(ang) * 0.95, 0)
            host.add(d)
          }
        }
      }
      // equation label (top) + type label (bottom)
      eqLabel = makeLabel(result.equation, { size: 0.85, color: result.ok ? '#fde68a' : '#fca5a5' })
      eqLabel.position.set(0, 4.8, 0)
      world.add(eqLabel)
      info = makeLabel(result.ok ? `${result.product} · ${result.type}` : 'No reaction', { size: 0.5, color: '#e2e8f0' })
      info.position.set(0, -3.6, 0)
      world.add(info)
    }
    build(initial)

    return {
      update(dt) {
        t += dt * (p.speed || 1) * 0.25 // one full cycle ≈ 4 s at speed 1
        const cyc = t % 1.3 // 0–1 animate, 1–1.3 hold, then restart
        const move = ease((cyc - 0.25) / 0.45)
        atoms.forEach((q) => {
          if (!q.end) return
          if (q.bounce) {
            // go to the middle and come back: no bond forms
            const k = Math.sin(Math.PI * ease((cyc - 0.2) / 0.8))
            q.mesh.position.lerpVectors(q.start, q.end, k)
          } else {
            q.mesh.position.lerpVectors(q.start, q.end, move)
          }
          q.mesh.rotation.y += dt * 0.6
        })
        // electron transfer: dots ride from metal atom to non-metal atom during the move
        electrons.forEach((e, i) => {
          const k = ease((cyc - 0.4 - i * 0.01) / 0.3)
          const a = e.from.mesh.position
          const b = e.to.mesh.position
          e.dot.position.set(a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k + Math.sin(k * Math.PI) * 0.9, 0.7)
          e.dot.visible = k < 0.999
        })
        eqLabel.material.opacity = cyc > 0.7 ? 1 : 0.55
      },
      setParams: build,
      reset() { build(p) },
      readouts() {
        const r = result
        if (!r) return []
        const rows = [
          ['Equation', r.equation],
          ['Result', r.ok ? r.product : 'No reaction'],
          ['Bond type', r.type],
          ['Why', r.why],
          ['What you see', r.see],
        ]
        const a = BY_Z[Math.round(p.element_a)]
        const b = BY_Z[Math.round(p.element_b)]
        if (a && b) rows.push(['Valency', `${a.sym}: ${a.valency} · ${b.sym}: ${b.valency}`])
        return rows
      },
      legend: [['#facc15', 'electron transferred (ionic)'], ['#67e8f9', 'full outer shell (noble gas)']],
    }
  },
}
