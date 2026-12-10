// probability.js — Roll dice (or toss coins) many times and watch the 3D bar chart grow.
// Experimental probability (what happened) slowly gets close to theoretical probability (what should).
// VISUAL MEMORY: "few rolls = bumpy bars, many rolls = bars settle at the true chance".
// Kind 3 = toss 6 coins, count heads → the BINOMIAL pattern: bars follow Pascal's row 1 6 15 20 15 6 1 (= ⁶Cₖ).
// Topics: Statistics (9), Statistics and Probability (10, 11), Probability (12),
//         Permutations and Combinations (11), Binomial Theorem (11).
import * as THREE from 'three'
import { fmt, mulberry32 } from './common.js'
import { clear, label, mat } from './kit.js'

export default {
  create({ scene, camera, controls }, initial) {
    const root = new THREE.Group()
    scene.add(root)
    camera.position.set(0, 6, 17)
    controls.target.set(0, 2, 0)
    let p, bars, counts, outcomes, done, rand, timer

    // possible results: 1 coin (H/T), 1 die (1–6) or 2 dice (sum 2–12)
    const C = (n, k) => { let r = 1; for (let i = 1; i <= k; i++) r = (r * (n - i + 1)) / i; return r }  // nCk
    const space = (kind) => (kind === 0 ? ['H', 'T'] : kind === 1 ? [1, 2, 3, 4, 5, 6] : kind === 2 ? [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] : [0, 1, 2, 3, 4, 5, 6])
    const theory = (kind, o) => (kind === 0 ? 1 / 2 : kind === 1 ? 1 / 6 : kind === 2 ? (6 - Math.abs(7 - o)) / 36 : C(6, o) / 64)
    const roll = (kind) => (kind === 0 ? (rand() < 0.5 ? 'H' : 'T') : kind === 1 ? 1 + Math.floor(rand() * 6)
      : kind === 2 ? 2 + Math.floor(rand() * 6) + Math.floor(rand() * 6)
        : Array.from({ length: 6 }, () => (rand() < 0.5 ? 1 : 0)).reduce((x, y) => x + y, 0))  // heads in 6 tosses

    function build(params) {
      p = { ...params }
      clear(root)
      const kind = Math.round(p.kind)
      outcomes = space(kind)
      counts = Object.fromEntries(outcomes.map((o) => [o, 0]))
      done = 0; timer = 0
      rand = mulberry32(Math.round(p.seed))
      bars = {}
      const w = 1.2, gap = 0.4, total = outcomes.length * (w + gap)
      outcomes.forEach((o, i) => {
        const x = -total / 2 + i * (w + gap) + w / 2
        const bar = new THREE.Mesh(new THREE.BoxGeometry(w, 1, w), mat(0x38bdf8))
        bar.position.set(x, 0, 0); bar.scale.y = 0.001
        // ghost bar = theoretical height (what the chance says)
        const ghost = new THREE.Mesh(new THREE.BoxGeometry(w * 1.05, 0.06, w * 1.05), mat(0xfbbf24))
        ghost.position.set(x, theory(kind, o) * 30, 0)
        bars[o] = bar
        root.add(bar, ghost, label(String(o), x, -0.6, 0.8, { size: 0.4, bg: null }))
      })
    }
    build(initial)

    return {
      update(dt) {
        if (done >= p.rolls) return
        const kind = Math.round(p.kind)
        timer += dt
        const per = Math.max(1, Math.round(p.rolls / 120))   // finish in ~4 s whatever the number of rolls
        while (timer > 1 / 30 && done < p.rolls) {
          timer -= 1 / 30
          for (let i = 0; i < per && done < p.rolls; i++) { counts[roll(kind)] += 1; done += 1 }
        }
        outcomes.forEach((o) => {
          const h = Math.max(0.001, (counts[o] / Math.max(1, done)) * 30)
          bars[o].scale.y = h
          bars[o].position.y = h / 2
        })
      },
      setParams: build,
      reset() { build(p) },
      readouts() {
        const kind = Math.round(p.kind)
        const best = outcomes.reduce((a, b) => (counts[b] > counts[a] ? b : a), outcomes[0])
        const pick = kind === 2 ? 7 : kind === 3 ? 3 : outcomes[0]
        return [
          ['Rolls done', `${done} / ${Math.round(p.rolls)}`],
          ['Most frequent', `${best} (${counts[best]} times)`],
          [`P(${pick}) experimental`, fmt(counts[pick] / Math.max(1, done), 3)],
          [`P(${pick}) theoretical`, fmt(theory(kind, pick), 3)],
          kind === 3 ? ['Binomial: P(k heads) = ⁶Cₖ / 2⁶', "Pascal's row 1 6 15 20 15 6 1"] : ['Rule', 'more trials → closer to theory'],
        ]
      },
      legend: [['#38bdf8', 'what happened (experimental)'], ['#fbbf24', 'what chance says (theoretical)']],
    }
  },
}
