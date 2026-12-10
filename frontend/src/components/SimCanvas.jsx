// SimCanvas.jsx — the 3D "stage" that hosts ONE simulation template.
// It owns the three.js renderer, camera, orbit controls (drag to rotate, scroll to zoom)
// and the animation loop; the template (sims/*.js) only builds objects and updates physics.
// FLOW: SimLab passes templateId + params -> template.create() -> every frame update(dt)
//       -> every 250 ms readouts() are sent back up to SimLab for the numbers panel.
import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { TEMPLATES } from '../sims/index.js'
import { disposeObject } from '../sims/common.js'
import { isLowData } from '../settings.js'

function webglAvailable() {
  try {
    const c = document.createElement('canvas')
    return Boolean(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')))
  } catch {
    return false
  }
}

export default function SimCanvas({ templateId, params, playing, resetKey, onReadouts, onLegend, onPick }) {
  const hostRef = useRef(null)
  const simRef = useRef(null)
  const playingRef = useRef(playing)
  const [failed, setFailed] = useState(false)
  playingRef.current = playing

  // (Re)create the whole 3D scene when the template changes.
  useEffect(() => {
    const host = hostRef.current
    const factory = TEMPLATES[templateId]
    if (!host || !factory) return undefined
    if (!webglAvailable()) {
      setFailed(true)
      return undefined
    }

    const low = isLowData()
    // Low-data/low-power: no antialiasing and 1× pixels = much less GPU work on cheap phones.
    const renderer = new THREE.WebGLRenderer({ antialias: !low, alpha: true, preserveDrawingBuffer: true })
    renderer.setPixelRatio(low ? 1 : Math.min(window.devicePixelRatio, 2)) // cap for laptop GPUs
    renderer.outputColorSpace = THREE.SRGBColorSpace
    host.appendChild(renderer.domElement)

    const scene = new THREE.Scene()
    scene.fog = new THREE.Fog(0x1b2433, 60, 160) // same colour as the lab stage background
    const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 1000)
    const controls = new OrbitControls(camera, renderer.domElement)
    controls.enableDamping = true
    scene.add(new THREE.AmbientLight(0xffffff, 0.55))
    const sunLight = new THREE.DirectionalLight(0xffffff, 1.6)
    sunLight.position.set(8, 14, 10)
    scene.add(sunLight)

    let sim
    try {
      sim = factory.create({ scene, camera, controls }, params)
    } catch (err) {
      console.error('Simulation failed to start', err)
      setFailed(true)
      renderer.dispose()
      host.removeChild(renderer.domElement)
      return undefined
    }
    simRef.current = sim
    onLegend?.(sim.legend || [])
    controls.update()

    // Keep the canvas the size of its box (works for phone, laptop and projector).
    const resize = () => {
      const w = host.clientWidth || 600
      const h = host.clientHeight || 400
      renderer.setSize(w, h, false)
      camera.aspect = w / h
      // Narrow/tall boxes (phones, side panels) would cut the scene's sides off. Widen the
      // vertical field of view so the HORIZONTAL view always matches a 1.5:1 screen.
      const base = Math.tan(THREE.MathUtils.degToRad(25))
      camera.fov = camera.aspect < 1.5
        ? Math.min(85, THREE.MathUtils.radToDeg(2 * Math.atan((base * 1.5) / camera.aspect)))
        : 50
      camera.updateProjectionMatrix()
    }
    const ro = new ResizeObserver(resize)
    ro.observe(host)
    resize()

    // TAP TO INSPECT: a short tap (not a drag-to-rotate) casts a ray from the camera through the
    // finger; templates that support it (e.g. solar_system.pick) return a fact card.
    const ray = new THREE.Raycaster()
    let down = null
    const onDown = (e) => { down = [e.clientX, e.clientY] }
    const onUp = (e) => {
      if (!down || !sim.pick) return
      const moved = Math.hypot(e.clientX - down[0], e.clientY - down[1])
      down = null
      if (moved > 6) return // that was a drag, not a tap
      const rect = renderer.domElement.getBoundingClientRect()
      const ndc = new THREE.Vector2(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1)
      ray.setFromCamera(ndc, camera)
      const info = sim.pick(ray)
      if (info) onPick?.(info)
    }
    renderer.domElement.addEventListener('pointerdown', onDown)
    renderer.domElement.addEventListener('pointerup', onUp)

    const clock = new THREE.Clock()
    let frame
    let sinceReadout = 1
    const loop = () => {
      frame = requestAnimationFrame(loop)
      const dt = Math.min(clock.getDelta(), 0.05) // clamp: a hidden tab must not cause a huge jump
      if (playingRef.current) sim.update(dt)
      controls.update()
      renderer.render(scene, camera)
      sinceReadout += dt
      if (sinceReadout > 0.25) {
        sinceReadout = 0
        onReadouts?.(sim.readouts())
      }
    }
    loop()

    return () => {
      cancelAnimationFrame(frame)
      renderer.domElement.removeEventListener('pointerdown', onDown)
      renderer.domElement.removeEventListener('pointerup', onUp)
      ro.disconnect()
      controls.dispose()
      ;[...scene.children].forEach(disposeObject)
      renderer.dispose()
      renderer.domElement.remove()
      simRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [templateId])

  // Slider moved -> tell the running template (no full scene rebuild).
  useEffect(() => {
    simRef.current?.setParams(params)
  }, [params])

  useEffect(() => {
    if (resetKey) simRef.current?.reset()
  }, [resetKey])

  if (failed) {
    return <div className="sim-fallback">3D is not supported on this device/browser. Try Chrome or Edge with hardware acceleration on.</div>
  }
  return <div ref={hostRef} className="sim-canvas" aria-label="Interactive 3D simulation. Drag to rotate, scroll to zoom." />
}
