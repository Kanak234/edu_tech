// bst.js — Binary Search Tree builder. Random keys are inserted one by one (smaller → left,
// larger → right); the tree smoothly re-arranges itself (x = in-order position, y = depth).
// When all keys are in, a SEARCH runs and its path lights up, counting comparisons = O(height).
import * as THREE from 'three'
import { disposeObject, makeLabel, mulberry32 } from './common.js'

export function buildKeys(n, seed) {
  const rand = mulberry32(seed * 1013)
  const keys = new Set()
  while (keys.size < n) keys.add(1 + Math.floor(rand() * 99))
  return { keys: [...keys], target: [...keys][Math.floor(rand() * n)] }
}

export default {
  create({ scene, camera, controls }, initial) {
    const root = new THREE.Group()
    scene.add(root)
    camera.position.set(0, -2, 26)
    controls.target.set(0, -4, 0)

    const nodeGeo = new THREE.SphereGeometry(0.7, 32, 16)
    const mats = {
      node: new THREE.MeshStandardMaterial({ color: 0x7c5cff, roughness: 0.35 }),
      new: new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0x78350f }),
      path: new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0x854d0e }),
      found: new THREE.MeshStandardMaterial({ color: 0x10b981, emissive: 0x065f46 }),
    }
    let dyn = null
    let edges = null
    let p, keys, target, rootNode, nodes, inserted, timer, searchPath, searchStep, phase, status

    function build(params) {
      p = { ...params }
      if (dyn) disposeObject(dyn)
      dyn = new THREE.Group()
      root.add(dyn)
      edges = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0x475569 }))
      dyn.add(edges)
      ;({ keys, target } = buildKeys(Math.round(p.nodes), Math.round(p.seed)))
      rootNode = null
      nodes = []
      inserted = 0
      timer = 0
      searchPath = []
      searchStep = 0
      phase = 'insert'
      status = 'Inserting keys…'
    }

    function insert(key) {
      const mesh = new THREE.Mesh(nodeGeo, mats.new)
      const label = makeLabel(String(key), { size: 0.75, bg: null })
      label.position.z = 0.8
      mesh.add(label)
      dyn.add(mesh)
      const node = { key, left: null, right: null, mesh, depth: 0, x: 0, y: 0 }
      if (!rootNode) {
        rootNode = node
      } else {
        let cur = rootNode
        for (;;) {
          node.depth++
          const side = key < cur.key ? 'left' : 'right'
          if (!cur[side]) { cur[side] = node; break }
          cur = cur[side]
        }
      }
      nodes.forEach((n) => { n.mesh.material = mats.node })
      nodes.push(node)
      // start the new node at its parent's spot so it "drops" into place
      mesh.position.set(0, 2, 0)
      layout()
    }

    function layout() {
      // In-order traversal gives each node its horizontal slot (sorted order left→right).
      const order = []
      const walk = (n) => { if (!n) return; walk(n.left); order.push(n); walk(n.right) }
      walk(rootNode)
      const spread = Math.min(2.2, 30 / Math.max(order.length, 1))
      order.forEach((n, i) => {
        n.x = (i - (order.length - 1) / 2) * spread
        n.y = 4 - n.depth * 2.4
      })
    }

    function height(n) { return n ? 1 + Math.max(height(n.left), height(n.right)) : 0 }

    function startSearch() {
      searchPath = []
      let cur = rootNode
      while (cur) {
        searchPath.push(cur)
        if (cur.key === target) break
        cur = target < cur.key ? cur.left : cur.right
      }
      phase = 'search'
      searchStep = 0
      status = `Searching for ${target}…`
    }

    build(initial)

    return {
      update(dt) {
        timer += dt * p.speed
        if (phase === 'insert' && timer >= 1) {
          timer = 0
          insert(keys[inserted++])
          if (inserted >= keys.length) { phase = 'pause'; status = `All ${keys.length} keys inserted` }
        } else if (phase === 'pause' && timer >= 1.5) {
          timer = 0
          nodes.forEach((n) => { n.mesh.material = mats.node })
          startSearch()
        } else if (phase === 'search' && timer >= 0.8 && searchStep < searchPath.length) {
          timer = 0
          const n = searchPath[searchStep++]
          n.mesh.material = n.key === target ? mats.found : mats.path
          if (searchStep === searchPath.length) { phase = 'done'; status = `Found ${target} in ${searchPath.length} comparisons` }
        }
        // smooth movement + rebuild edge lines
        const seg = []
        nodes.forEach((n) => {
          n.mesh.position.x += (n.x - n.mesh.position.x) * Math.min(1, dt * 6)
          n.mesh.position.y += (n.y - n.mesh.position.y) * Math.min(1, dt * 6)
        })
        nodes.forEach((n) => {
          for (const c of [n.left, n.right]) if (c) seg.push(n.mesh.position.clone(), c.mesh.position.clone())
        })
        edges.geometry.dispose()
        edges.geometry = new THREE.BufferGeometry().setFromPoints(seg)
      },
      setParams(params) {
        if (Math.round(params.nodes) !== Math.round(p.nodes) || Math.round(params.seed) !== Math.round(p.seed)) build(params)
        else p = { ...params }
      },
      reset() { build(p) },
      readouts() {
        const h = height(rootNode)
        return [
          ['Status', status],
          ['Keys inserted', `${inserted} / ${keys.length}`],
          ['Tree height', `${h}`],
          ['Best possible height ⌈log₂(n+1)⌉', `${Math.ceil(Math.log2(inserted + 1))}`],
          ['Insert order', keys.slice(0, inserted).join(', ') || '—'],
        ]
      },
      legend: [['#f59e0b', 'just inserted'], ['#facc15', 'search path'], ['#10b981', 'found']],
    }
  },
}
