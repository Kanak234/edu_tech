// cell_division.js — Mitosis and meiosis, step by step (Class 10 & 11 Biology).
// Every chromosome is drawn as TWO sister chromatids joined at a centromere. Homologous pairs have
// the same colour family (dark = from mother, light = from father) and the same length.
//   MITOSIS:  interphase → prophase → metaphase → anaphase (sisters separate) → telophase → cytokinesis
//             → 2 cells, each with the SAME number of chromosomes (2n). Used for growth and repair.
//   MEIOSIS:  prophase I (homologues pair up, crossing over) → metaphase I (pairs on the plate)
//             → anaphase I (homologues separate) → telophase I → metaphase II → anaphase II (sisters separate)
//             → 4 cells, each with HALF the chromosomes (n). Makes gametes (egg / sperm).
// HOW IT WORKS: each phase is a "keyframe" (where every chromatid, cell membrane and nucleus should
// be). update() moves smoothly from one keyframe to the next — like a flip book.
// FLOW: params {division, pairs, speed} -> build() makes chromatids + keyframes -> update(dt).
import * as THREE from 'three'
import { makeLabel, mulberry32 } from './common.js'

const PAIR_COLORS = [[0xdc2626, 0xfca5a5], [0x2563eb, 0x93c5fd], [0x16a34a, 0x86efac], [0xd97706, 0xfcd34d]]
const V = (x, y, z = 0) => new THREE.Vector3(x, y, z)

export default {
  create({ scene, camera, controls }, initial) {
    const root = new THREE.Group()
    scene.add(root)
    camera.position.set(2.5, 1.5, 11)
    controls.target.set(0, 0, 0)

    // 4 cell membranes and 4 nuclei are always present; in early phases they overlap and look like one.
    const membranes = []
    const nuclei = []
    for (let i = 0; i < 4; i++) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 24), new THREE.MeshStandardMaterial({ color: 0xa78bfa, transparent: true, opacity: 0.13, depthWrite: false }))
      const n = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), new THREE.MeshStandardMaterial({ color: 0x7c3aed, transparent: true, opacity: 0.18, depthWrite: false }))
      root.add(m, n)
      membranes.push(m)
      nuclei.push(n)
    }
    const spindle = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.45 }))
    root.add(spindle)

    let p, chromatids, frames, t, phaseLabel, chromo
    function build(params) {
      p = { ...params }
      t = 0
      if (chromo) { chromo.traverse((o) => { o.geometry?.dispose?.(); o.material?.dispose?.() }); root.remove(chromo) }
      if (phaseLabel) { phaseLabel.material.map.dispose(); root.remove(phaseLabel) }
      chromo = new THREE.Group()
      root.add(chromo)
      const meiosis = Math.round(p.division) === 1
      const P = Math.round(p.pairs) // homologous pairs → 2n = 2P chromosomes
      const N = 2 * P
      const rnd = mulberry32(7)

      // ---- chromatid meshes: index (i = chromosome, c = sister 0/1)
      chromatids = []
      for (let i = 0; i < N; i++) {
        const k = i >> 1 // pair
        const h = i & 1 // homologue: 0 maternal, 1 paternal
        const len = 0.95 - k * 0.13
        for (let c = 0; c < 2; c++) {
          const g = new THREE.Group()
          const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, len * 1.2, 4, 10), new THREE.MeshStandardMaterial({ color: PAIR_COLORS[k][h], roughness: 0.4 }))
          const cen = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), new THREE.MeshStandardMaterial({ color: 0xffffff }))
          g.add(body, cen)
          chromo.add(g)
          chromatids.push({ g, i, k, h, c })
        }
      }
      // ---- keyframe helpers: chromatid placement {pos, rot (radians about z), scale}
      const scatter = []
      for (let i = 0; i < N; i++) scatter.push(V((rnd() - 0.5) * 2.2, (rnd() - 0.5) * 2.2, (rnd() - 0.5) * 0.6))
      const sis = (c) => (c ? 0.14 : -0.14) // sister chromatids sit side by side
      const kf = (fn) => chromatids.map((q) => fn(q))
      // slot(j, n): spread n chromosomes over the equator PLANE (y–z), 2 per row, so they never overlap.
      const slot = (j, n, gap = 1.35) => {
        const rows = Math.ceil(n / 2)
        return { y: (Math.floor(j / 2) - (rows - 1) / 2) * gap, z: n === 1 ? 0 : (j % 2 ? 0.55 : -0.55) }
      }
      const cell = (list) => [0, 1, 2, 3].map((j) => list[Math.min(j, list.length - 1)])

      const one = cell([{ pos: V(0, 0), r: 3 }])
      const two = cell([{ pos: V(-2.4, 0), r: 2.2 }, { pos: V(-2.4, 0), r: 2.2 }, { pos: V(2.4, 0), r: 2.2 }, { pos: V(2.4, 0), r: 2.2 }])
      const four = cell([{ pos: V(-2.4, 1.5), r: 1.45 }, { pos: V(-2.4, -1.5), r: 1.45 }, { pos: V(2.4, 1.5), r: 1.45 }, { pos: V(2.4, -1.5), r: 1.45 }])
      const nucOne = cell([{ pos: V(0, 0), r: 1.9, o: 0.2 }])
      const nucGone = cell([{ pos: V(0, 0), r: 1.9, o: 0 }])
      const nucTwo = cell([{ pos: V(-2.4, 0), r: 1.1, o: 0.2 }, { pos: V(-2.4, 0), r: 1.1, o: 0.2 }, { pos: V(2.4, 0), r: 1.1, o: 0.2 }, { pos: V(2.4, 0), r: 1.1, o: 0.2 }])
      const nucTwoGone = nucTwo.map((n) => ({ ...n, o: 0 }))
      const nucFour = four.map((c) => ({ pos: c.pos, r: 0.7, o: 0.2 }))
      const loose = kf((q) => ({ pos: scatter[q.i].clone().add(V(sis(q.c), 0)), rot: q.i * 0.7, scale: 0.35 }))
      const condensed = kf((q) => ({ pos: scatter[q.i].clone().add(V(sis(q.c), 0)), rot: q.i * 0.7, scale: 1 }))

      if (!meiosis) {
        const plate = kf((q) => { const o = slot(q.i, N); return { pos: V(sis(q.c), o.y, o.z), rot: 0, scale: 1 } })
        const poles = kf((q) => { const o = slot(q.i, N, 0.85); return { pos: V(q.c ? 2.4 : -2.4, o.y, o.z), rot: 0, scale: 0.75 } })
        const relax = kf((q) => { const o = slot(q.i, N, 0.5); return { pos: V(q.c ? 2.4 : -2.4, o.y, o.z), rot: q.i * 0.9, scale: 0.4 } })
        frames = [
          { name: 'Interphase', desc: 'DNA copies itself (S phase). Each chromosome now has two identical sister chromatids — still thin and loose.', ch: loose, cells: one, nuc: nucOne, n: N, count: 1 },
          { name: 'Prophase', desc: 'Chromosomes coil up and become thick and visible. The nuclear envelope starts to break down; spindle fibres form.', ch: condensed, cells: one, nuc: nucGone, n: N, count: 1 },
          { name: 'Metaphase', desc: 'Chromosomes line up in ONE row on the equator (metaphase plate). Spindle fibres hold each centromere from both poles.', ch: plate, cells: one, nuc: nucGone, n: N, count: 1, spindle: true },
          { name: 'Anaphase', desc: 'Centromeres split; sister chromatids are pulled to OPPOSITE poles. Each pole gets a full set.', ch: poles, cells: cell([{ pos: V(-0.6, 0), r: 3 }, { pos: V(-0.6, 0), r: 3 }, { pos: V(0.6, 0), r: 3 }, { pos: V(0.6, 0), r: 3 }]), nuc: nucGone, n: N, count: 1, spindle: true },
          { name: 'Telophase', desc: 'Chromosomes reach the poles and uncoil; a new nuclear envelope forms around each set.', ch: relax, cells: cell([{ pos: V(-1.4, 0), r: 2.6 }, { pos: V(-1.4, 0), r: 2.6 }, { pos: V(1.4, 0), r: 2.6 }, { pos: V(1.4, 0), r: 2.6 }]), nuc: nucTwo, n: N, count: 1 },
          { name: 'Cytokinesis', desc: 'The cytoplasm divides. Result: 2 identical daughter cells, each with 2n chromosomes — same as the parent.', ch: relax, cells: two, nuc: nucTwo, n: N, count: 2 },
        ]
      } else {
        // Meiosis I: homologues pair up; at the plate each pair's two homologues face opposite poles.
        // The side each one faces is random for each pair (independent assortment) — flip odd pairs.
        const side = (q) => ((q.h ^ (q.k & 1)) ? 1 : -1)
        const paired = kf((q) => { const o = slot(q.k, P, 1.5); return { pos: V(side(q) * 0.34 + sis(q.c), o.y + 0.2, o.z), rot: 0.15, scale: 1 } })
        const plate1 = kf((q) => { const o = slot(q.k, P, 1.45); return { pos: V(side(q) * 0.38 + sis(q.c), o.y, o.z), rot: 0, scale: 1 } })
        const poles1 = kf((q) => { const o = slot(q.k, P, 1.0); return { pos: V(side(q) * 2.4 + sis(q.c), o.y, o.z), rot: 0, scale: 0.8 } })
        // Meiosis II: in each cell the chromosomes line up again (now horizontally) and sisters split up/down.
        // chromatids now lie horizontally (rot 90°), spread in depth (z) so they don't overlap
        const zz = (k) => (k - (P - 1) / 2) * 0.55
        const plate2 = kf((q) => ({ pos: V(side(q) * 2.4, sis(q.c), zz(q.k)), rot: Math.PI / 2, scale: 0.8 }))
        const poles2 = kf((q) => ({ pos: V(side(q) * 2.4, q.c ? 1.5 : -1.5, zz(q.k)), rot: Math.PI / 2, scale: 0.65 }))
        const relax2 = kf((q) => ({ pos: V(side(q) * 2.4, q.c ? 1.5 : -1.5, zz(q.k) * 0.6), rot: Math.PI / 2 + q.k, scale: 0.4 }))
        frames = [
          { name: 'Interphase', desc: 'DNA is copied: every chromosome becomes two sister chromatids.', ch: loose, cells: one, nuc: nucOne, n: N, count: 1 },
          { name: 'Prophase I', desc: 'Homologous chromosomes (one from mother, one from father) PAIR UP — synapsis. Crossing over swaps pieces between them → variation.', ch: paired, cells: one, nuc: nucGone, n: N, count: 1 },
          { name: 'Metaphase I', desc: 'PAIRS (not single chromosomes) line up on the equator. Which side each parent\'s copy faces is random — independent assortment.', ch: plate1, cells: one, nuc: nucGone, n: N, count: 1, spindle: true },
          { name: 'Anaphase I', desc: 'Homologous chromosomes separate to opposite poles. Sister chromatids stay TOGETHER.', ch: poles1, cells: cell([{ pos: V(-0.8, 0), r: 3 }, { pos: V(-0.8, 0), r: 3 }, { pos: V(0.8, 0), r: 3 }, { pos: V(0.8, 0), r: 3 }]), nuc: nucGone, n: N, count: 1, spindle: true },
          { name: 'Telophase I + cytokinesis', desc: '2 cells form. Each has only n chromosomes (one of each pair) — the number is now HALVED. Meiosis I is the reduction division.', ch: poles1, cells: two, nuc: nucTwo, n: P, count: 2 },
          { name: 'Metaphase II', desc: 'In both cells the chromosomes line up again; no DNA copying happens before meiosis II.', ch: plate2, cells: two, nuc: nucTwoGone, n: P, count: 2, spindle2: true },
          { name: 'Anaphase II', desc: 'Now the sister chromatids separate — like in mitosis.', ch: poles2, cells: cell([{ pos: V(-2.4, 0.5), r: 2.1 }, { pos: V(-2.4, -0.5), r: 2.1 }, { pos: V(2.4, 0.5), r: 2.1 }, { pos: V(2.4, -0.5), r: 2.1 }]), nuc: nucTwoGone, n: P, count: 2, spindle2: true },
          { name: 'Telophase II + cytokinesis', desc: 'Result: 4 cells, each with n chromosomes and a DIFFERENT mix of genes. In humans: 46 → 23 (gametes).', ch: relax2, cells: four, nuc: nucFour, n: P, count: 4 },
        ]
      }
      phaseLabel = makeLabel(frames[0].name, { size: 0.7 })
      phaseLabel.position.set(0, 3.8, 0)
      root.add(phaseLabel)
      applyFrame(frames[0], frames[0], 0)
    }

    let shownName = ''
    let current = null
    function applyFrame(a, b, f) {
      const s = f * f * (3 - 2 * f) // smooth
      chromatids.forEach((q, idx) => {
        const A = a.ch[idx]
        const B = b.ch[idx]
        q.g.position.lerpVectors(A.pos, B.pos, s)
        q.g.rotation.z = A.rot + (B.rot - A.rot) * s
        const sc = A.scale + (B.scale - A.scale) * s
        q.g.scale.setScalar(sc)
      })
      for (let j = 0; j < 4; j++) {
        membranes[j].position.lerpVectors(a.cells[j].pos, b.cells[j].pos, s)
        membranes[j].scale.setScalar(a.cells[j].r + (b.cells[j].r - a.cells[j].r) * s)
        nuclei[j].position.lerpVectors(a.nuc[j].pos, b.nuc[j].pos, s)
        nuclei[j].scale.setScalar(a.nuc[j].r + (b.nuc[j].r - a.nuc[j].r) * s)
        nuclei[j].material.opacity = a.nuc[j].o + (b.nuc[j].o - a.nuc[j].o) * s
      }
      // spindle fibres: from the two poles of each cell to every centromere (only in M phases)
      const target = f < 0.5 ? a : b
      const pts = []
      if (target.spindle || target.spindle2) {
        chromatids.forEach((q) => {
          const cpos = q.g.position
          if (target.spindle) {
            const pole = q.g.position.x < 0 || (Math.abs(cpos.x) < 0.25 && q.c === 0) ? V(-3.3, 0) : V(3.3, 0)
            pts.push(pole, cpos.clone())
          } else {
            const cx = cpos.x < 0 ? -2.4 : 2.4
            pts.push(V(cx, cpos.y >= 0 && q.c ? 2.3 : -2.3), cpos.clone())
          }
        })
      }
      spindle.geometry.dispose()
      spindle.geometry = new THREE.BufferGeometry().setFromPoints(pts)
      current = target
      if (target.name !== shownName) {
        shownName = target.name
        phaseLabel.material.map.dispose()
        root.remove(phaseLabel)
        phaseLabel = makeLabel(target.name, { size: 0.7 })
        phaseLabel.position.set(0, 3.8, 0)
        root.add(phaseLabel)
      }
    }
    build(initial)

    const PHASE_SEC = 3 // seconds per phase at speed 1 (2 s move + 1 s hold)
    return {
      update(dt) {
        t += dt * p.speed
        const total = frames.length * PHASE_SEC
        const tt = t % total
        const k = Math.floor(tt / PHASE_SEC)
        const local = (tt % PHASE_SEC) / PHASE_SEC
        // move during the first 2/3 of the phase, hold during the last 1/3 so it can be read
        const f = Math.min(1, local / 0.66)
        const from = frames[k]
        const to = frames[(k + 1) % frames.length]
        if (k === frames.length - 1) applyFrame(from, from, 1) // hold the final result, then restart
        else applyFrame(from, to, f)
      },
      setParams: (np) => { shownName = ''; build(np) },
      reset() { shownName = ''; build(p) },
      readouts() {
        const meiosis = Math.round(p.division) === 1
        const P = Math.round(p.pairs)
        const fr = current || frames[0]
        return [
          ['Division', meiosis ? 'Meiosis (makes gametes)' : 'Mitosis (growth & repair)'],
          ['Phase', fr.name],
          ['What happens', fr.desc],
          ['Cells now', `${fr.count}`],
          ['Chromosomes per cell', `${fr.n} (${fr.n === 2 * P ? '2n — diploid' : 'n — haploid'})`],
          ['Final result', meiosis ? `4 cells × ${P} chromosomes (n)` : `2 cells × ${2 * P} chromosomes (2n)`],
        ]
      },
      legend: [['#dc2626', 'pair 1 (dark = mother, light = father)'], ['#2563eb', 'pair 2'], ['#ffffff', 'centromere'], ['#a78bfa', 'cell membrane']],
    }
  },
}
