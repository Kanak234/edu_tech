// sorting.js — 3D bars sorted step by step (bubble / selection / insertion sort).
// HOW: on build we run the algorithm once and RECORD every step (compare / swap) with
// a snapshot of the array. Animation then just plays those recorded steps — so the
// visual is always exactly what the algorithm did, and comparisons/swaps are counted.
import * as THREE from 'three'
import { mulberry32 } from './common.js'

const NAMES = ['Bubble sort', 'Selection sort', 'Insertion sort']
const BIG_O = ['O(n²)', 'O(n²)', 'O(n²) (O(n) if already sorted)']

export function recordSteps(input, algorithm) {
  const a = [...input]
  const steps = []
  let comparisons = 0
  let swaps = 0
  const push = (type, i, j, sortedFrom = null) =>
    steps.push({ type, i, j, arr: [...a], comparisons, swaps, sortedFrom })

  if (algorithm === 0) {
    for (let end = a.length - 1; end > 0; end--) {
      for (let i = 0; i < end; i++) {
        comparisons++
        push('compare', i, i + 1, end + 1)
        if (a[i] > a[i + 1]) {
          ;[a[i], a[i + 1]] = [a[i + 1], a[i]]
          swaps++
          push('swap', i, i + 1, end + 1)
        }
      }
    }
  } else if (algorithm === 1) {
    for (let s = 0; s < a.length - 1; s++) {
      let min = s
      for (let i = s + 1; i < a.length; i++) {
        comparisons++
        push('compare', min, i)
        if (a[i] < a[min]) min = i
      }
      if (min !== s) {
        ;[a[s], a[min]] = [a[min], a[s]]
        swaps++
        push('swap', s, min)
      }
    }
  } else {
    for (let i = 1; i < a.length; i++) {
      let j = i
      while (j > 0) {
        comparisons++
        push('compare', j - 1, j)
        if (a[j - 1] <= a[j]) break
        ;[a[j - 1], a[j]] = [a[j], a[j - 1]]
        swaps++
        push('swap', j - 1, j)
        j--
      }
    }
  }
  steps.push({ type: 'done', i: -1, j: -1, arr: [...a], comparisons, swaps })
  return steps
}

export default {
  create({ scene, camera, controls }, initial) {
    const root = new THREE.Group()
    scene.add(root)
    controls.target.set(0, 3, 0)

    const mats = {
      base: new THREE.MeshStandardMaterial({ color: 0x6366f1, roughness: 0.4 }),
      compare: new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0x713f12 }),
      swap: new THREE.MeshStandardMaterial({ color: 0xf43f5e, emissive: 0x7f1d1d }),
      sorted: new THREE.MeshStandardMaterial({ color: 0x10b981, roughness: 0.4 }),
    }
    const boxGeo = new THREE.BoxGeometry(1, 1, 1)
    boxGeo.translate(0, 0.5, 0) // grow upwards from the floor
    let bars = []
    let p, steps, idx, acc, width, gap

    function build(params) {
      p = { ...params }
      bars.forEach((b) => root.remove(b))
      const n = Math.round(p.size)
      const rand = mulberry32(n * 31 + 5)
      const values = Array.from({ length: n }, () => 1 + Math.floor(rand() * 20))
      steps = recordSteps(values, Math.round(p.algorithm))
      idx = 0
      acc = 0
      gap = 16 / n
      width = gap * 0.75
      bars = values.map(() => {
        const m = new THREE.Mesh(boxGeo, mats.base)
        root.add(m)
        return m
      })
      camera.position.set(0, 8, 20)
      apply(steps[0])
    }

    function apply(step) {
      step.arr.forEach((v, k) => {
        const b = bars[k]
        b.scale.set(width, v * 0.4, width)
        b.position.x = -8 + gap / 2 + k * gap
        let m = mats.base
        if (step.type === 'done') m = mats.sorted
        else if (step.sortedFrom !== null && step.sortedFrom !== undefined && k >= step.sortedFrom) m = mats.sorted
        if (k === step.i || k === step.j) m = step.type === 'swap' ? mats.swap : mats.compare
        b.material = m
      })
    }

    build(initial)

    return {
      update(dt) {
        if (idx >= steps.length - 1) return
        acc += dt * p.speed
        while (acc >= 1 && idx < steps.length - 1) {
          acc -= 1
          idx++
        }
        apply(steps[idx])
      },
      setParams(params) {
        const rebuild = Math.round(params.size) !== Math.round(p.size) || Math.round(params.algorithm) !== Math.round(p.algorithm)
        if (rebuild) build(params)
        else p = { ...params }
      },
      reset() { idx = 0; acc = 0; apply(steps[0]) },
      readouts() {
        const s = steps[idx]
        return [
          ['Algorithm', NAMES[Math.round(p.algorithm)]],
          ['Comparisons', `${s.comparisons}`],
          ['Swaps', `${s.swaps}`],
          ['Step', `${idx} / ${steps.length - 1}`],
          ['Time complexity', BIG_O[Math.round(p.algorithm)]],
        ]
      },
      legend: [['#facc15', 'comparing'], ['#f43f5e', 'swapping'], ['#10b981', 'sorted']],
    }
  },
}
