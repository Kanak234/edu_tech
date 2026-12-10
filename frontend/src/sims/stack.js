// stack.js — Stack (LIFO) and Queue (FIFO) as 3D blocks.
// Stack: plates piled up — you add (push) and remove (pop) only at the TOP.
// Queue: a line at the ration shop — join at the REAR (enqueue), leave from the FRONT (dequeue).
// The "Items" slider pushes/pops (or enqueues/dequeues); the block that moved last is highlighted
// and the operation log shows the order — so "Last In, First Out" is something you SEE.
// Topics: Stack (Class 12 Computer Science); also linked from the Sorting/Searching labs.
import * as THREE from 'three'
import { clear, label, mat } from './kit.js'

const COLORS = [0xef4444, 0xf97316, 0xeab308, 0x22c55e, 0x14b8a6, 0x3b82f6, 0x8b5cf6, 0xec4899, 0x64748b, 0xa16207, 0x0ea5e9, 0x84cc16]

export default {
  create({ scene, camera, controls }, initial) {
    const root = new THREE.Group()
    scene.add(root)
    camera.position.set(5, 6, 15)
    controls.target.set(0, 3, 0)
    let p, items = [], next = 1, log = [], mode = 0, moving = null

    function draw() {
      clear(root)
      const base = new THREE.Mesh(new THREE.BoxGeometry(mode ? 14 : 3.4, 0.2, 2.6), mat(0x475569))
      base.position.y = -0.1
      root.add(base)
      items.forEach((v, i) => {
        const b = new THREE.Mesh(new THREE.BoxGeometry(mode ? 1 : 3, mode ? 1.6 : 0.7, 2), mat(COLORS[(v - 1) % COLORS.length]))
        if (mode === 0) b.position.set(0, 0.4 + i * 0.75, 0)
        else b.position.set(-6 + i * 1.15, 0.85, 0)
        if (v === moving) b.scale.setScalar(1.08)
        root.add(b, label(String(v), b.position.x, b.position.y, 1.2, { size: 0.4, bg: null }))
      })
      if (mode === 0) root.add(label('TOP ↓ push / pop', 0, 0.9 + Math.max(items.length, 1) * 0.75, 0, { size: 0.45 }))
      else root.add(label('FRONT (dequeue) ←', -6.5, 2.6, 0, { size: 0.4 }), label('→ REAR (enqueue)', 6, 2.6, 0, { size: 0.4 }))
    }

    function build(params) {
      const target = Math.round(params.items)
      const newMode = Math.round(params.mode)
      if (!p || newMode !== mode) { items = []; next = 1; log = []; mode = newMode }
      // move towards the slider value one operation at a time, logging each step
      while (items.length < target) { items.push(next); log.unshift(mode ? `enqueue(${next})` : `push(${next})`); moving = next; next++ }
      while (items.length > target) {
        const out = mode ? items.shift() : items.pop()   // queue removes the OLDEST, stack the NEWEST
        log.unshift(mode ? `dequeue() → ${out}` : `pop() → ${out}`)
        moving = null
      }
      log = log.slice(0, 6)
      p = { ...params }
      draw()
    }
    build(initial)

    return {
      update() {},
      setParams: build,
      reset() { p = null; build({ ...initial, mode: initial.mode }) },
      readouts() {
        const q = Math.round(p.mode) === 1
        return [
          ['Structure', q ? 'Queue — FIFO (first in, first out)' : 'Stack — LIFO (last in, first out)'],
          [q ? 'Front / Rear' : 'Top', q ? `${items[0] ?? '—'} / ${items[items.length - 1] ?? '—'}` : String(items[items.length - 1] ?? 'empty')],
          ['Size', String(items.length)],
          ['Last operations', log.join(', ') || '—'],
          ['Real life', q ? 'ticket line, printer jobs' : 'plates, undo button, browser back'],
        ]
      },
      legend: [['#64748b', 'each block = one item (number = order it came in)']],
    }
  },
}
