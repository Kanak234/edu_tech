// venn.js — Sets as a Venn diagram: two overlapping circles A and B inside the universal set U,
// with dots for elements. Sliders set n(A), n(B) and n(A ∩ B); the readouts show union, difference,
// complement and the formula n(A ∪ B) = n(A) + n(B) − n(A ∩ B).
// VISUAL MEMORY: "the overlap is counted twice — so subtract it once".
// Topics: Sets, Relations and Functions (11) (also Probability: P(A ∪ B)).
import * as THREE from 'three'
import { mulberry32 } from './common.js'
import { clear, flat, label, line } from './kit.js'

function ring(cx, r, color) {
  const pts = []
  for (let i = 0; i <= 72; i++) { const t = (i / 72) * Math.PI * 2; pts.push([cx + r * Math.cos(t), r * Math.sin(t), 0]) }
  return line(pts, color)
}

export default {
  create({ scene, camera, controls }, initial) {
    const root = new THREE.Group()
    scene.add(root)
    camera.position.set(0, 0, 18)
    controls.target.set(0, 0, 0)
    let p, n

    function build(params) {
      p = { ...params }
      clear(root)
      const both = Math.min(Math.round(p.both), Math.round(p.a), Math.round(p.b))
      n = { A: Math.round(p.a), B: Math.round(p.b), both, U: Math.max(Math.round(p.u), Math.round(p.a) + Math.round(p.b) - both) }
      const R = 4, gap = 2.6
      root.add(line([[-9, -6, 0], [9, -6, 0], [9, 6, 0], [-9, 6, 0], [-9, -6, 0]], 0x94a3b8))   // universal set U
      const disc = (cx, color) => { const m = new THREE.Mesh(new THREE.CircleGeometry(R, 64), flat(color, { transparent: true, opacity: 0.22 })); m.position.x = cx; return m }
      root.add(disc(-gap, 0xef4444), disc(gap, 0x3b82f6), ring(-gap, R, 0xef4444), ring(gap, R, 0x3b82f6))
      root.add(label('A', -gap - 3, 4.2, 0, { size: 0.6, color: '#fca5a5' }), label('B', gap + 3, 4.2, 0, { size: 0.6, color: '#93c5fd' }), label('U', -8.2, 5.2, 0, { size: 0.5 }))
      // dots: only-A region, overlap, only-B region, outside (in U)
      const rnd = mulberry32(7)
      const inA = (x, y) => Math.hypot(x + gap, y) < R - 0.3, inB = (x, y) => Math.hypot(x - gap, y) < R - 0.3
      const place = (count, test, color) => {
        for (let k = 0, tries = 0; k < count && tries < 5000; tries++) {
          const x = -8.6 + rnd() * 17.2, y = -5.6 + rnd() * 11.2
          if (!test(x, y)) continue
          const d = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), flat(color)); d.position.set(x, y, 0.05); root.add(d); k++
        }
      }
      place(n.A - both, (x, y) => inA(x, y) && !inB(x, y), 0xfca5a5)
      place(both, (x, y) => inA(x, y) && inB(x, y), 0xfde047)
      place(n.B - both, (x, y) => inB(x, y) && !inA(x, y), 0x93c5fd)
      place(n.U - (n.A + n.B - both), (x, y) => !inA(x, y) && !inB(x, y) && Math.hypot(x + gap, y) > R + 0.2 && Math.hypot(x - gap, y) > R + 0.2, 0xe2e8f0)
    }
    build(initial)

    return {
      update() {},
      setParams: build,
      reset() { build(p) },
      readouts() {
        const uni = n.A + n.B - n.both
        return [['n(A ∪ B) = n(A) + n(B) − n(A ∩ B)', `${n.A} + ${n.B} − ${n.both} = ${uni}`], ['n(A ∩ B) (yellow)', String(n.both)],
          ['n(A − B), n(B − A)', `${n.A - n.both}, ${n.B - n.both}`], ["n(A ∪ B)' (outside both)", String(n.U - uni)], ['P(A ∪ B)', `${uni}/${n.U}`]]
      },
      legend: [['#fca5a5', 'only A'], ['#fde047', 'A ∩ B'], ['#93c5fd', 'only B'], ['#e2e8f0', 'neither (complement)']],
    }
  },
}
