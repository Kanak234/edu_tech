// fraction.js — A fraction you can SEE: a 3D pizza (circle) or chocolate bar cut into equal parts,
// with the numerator's parts lifted and coloured. Also shows decimal, percent and an equivalent fraction.
// VISUAL MEMORY: "denominator = how many equal pieces, numerator = how many you take".
// Topics: Fractions (6), Ratio and Percentage (7), Rational Numbers (8), Number Systems (9), Real Numbers (10).
import * as THREE from 'three'
import { fmt } from './common.js'
import { clear, label, mat } from './kit.js'

const gcd = (a, b) => (b ? gcd(b, a % b) : a)

export default {
  create({ scene, camera, controls }, initial) {
    const root = new THREE.Group()
    scene.add(root)
    camera.position.set(0, 9, 13)
    controls.target.set(0, 0, 0)
    let p, lifted = []

    function build(params) {
      p = { ...params }
      clear(root)
      lifted = []
      const den = Math.round(p.denominator)
      const num = Math.min(Math.round(p.numerator), den * 2) // allow improper fractions up to 2 wholes
      const wholes = Math.max(1, Math.ceil(num / den))
      for (let w = 0; w < wholes; w++) {
        const ox = (w - (wholes - 1) / 2) * 9
        for (let i = 0; i < den; i++) {
          const taken = w * den + i < num
          let mesh
          if (p.shape < 0.5) {
            // pizza slice: a cylinder wedge
            const a0 = (i / den) * Math.PI * 2, da = (Math.PI * 2) / den
            mesh = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 3.6, 0.6, Math.max(8, 64 / den), 1, false, a0, da * 0.97),
              mat(taken ? 0xf97316 : 0x475569))
            mesh.position.x = ox
          } else {
            // chocolate bar: equal blocks in a row
            const wBlock = 7 / den
            mesh = new THREE.Mesh(new THREE.BoxGeometry(wBlock * 0.94, 0.6, 3), mat(taken ? 0x92400e : 0x475569))
            mesh.position.x = ox - 3.5 + wBlock * (i + 0.5)
          }
          if (taken) lifted.push(mesh)
          root.add(mesh)
        }
      }
      root.add(label(`${num} / ${den}`, 0, 3.5, 0, { size: 0.9 }))
    }
    build(initial)
    let t = 0

    return {
      update(dt) {
        t += dt
        // taken pieces float up and down a little — the eye remembers what moves
        lifted.forEach((m, i) => { m.position.y = 0.6 + Math.sin(t * 2 + i * 0.4) * 0.15 })
      },
      setParams: build,
      reset() { build(p) },
      readouts() {
        const den = Math.round(p.denominator)
        const num = Math.min(Math.round(p.numerator), den * 2)
        const g = gcd(num, den) || 1
        return [
          ['Fraction', `${num}/${den}${g > 1 ? ` = ${num / g}/${den / g} (simplest)` : ''}`],
          ['Equivalent', `${num * 2}/${den * 2} = ${num * 3}/${den * 3}`],
          ['Decimal', fmt(num / den, 3)],
          ['Percent', `${fmt((100 * num) / den, 1)} %`],
        ]
      },
      legend: [['#f97316', 'parts taken (numerator)'], ['#475569', 'remaining parts']],
    }
  },
}
