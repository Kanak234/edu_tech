// common.js — small helpers shared by all 3D simulation templates.
import * as THREE from 'three'

// Text label that always faces the camera (a "sprite" with text drawn on a canvas).
// WHY canvas sprites: three.js has no built-in text; this is the lightest way.
export function makeLabel(text, { size = 0.6, color = '#ffffff', bg = 'rgba(10,14,30,0.75)', bold = true } = {}) {
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')
  const font = `${bold ? '700' : '500'} 48px Inter, system-ui, sans-serif`
  ctx.font = font
  const w = Math.ceil(ctx.measureText(text).width) + 32
  canvas.width = w
  canvas.height = 72
  ctx.font = font
  if (bg) {
    ctx.fillStyle = bg
    const r = 20
    ctx.beginPath()
    ctx.roundRect ? ctx.roundRect(0, 0, w, 72, r) : ctx.rect(0, 0, w, 72)
    ctx.fill()
  }
  ctx.fillStyle = color
  ctx.textBaseline = 'middle'
  ctx.fillText(text, 16, 38)
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }))
  sprite.scale.set((size * w) / 72, size, 1)
  sprite.renderOrder = 10
  return sprite
}

// Free GPU memory of an object and everything inside it (called when a sim is rebuilt/closed).
export function disposeObject(obj) {
  obj.traverse((o) => {
    o.geometry?.dispose?.()
    const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : []
    mats.forEach((m) => {
      m.map?.dispose?.()
      m.dispose?.()
    })
  })
  obj.parent?.remove(obj)
}

// Deterministic random numbers from a seed (same seed = same BST every time — good for demos).
export function mulberry32(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export const fmt = (v, d = 2) => (Number.isFinite(v) ? Number(v).toFixed(d) : '—')
