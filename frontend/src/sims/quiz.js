// quiz.js — "Check yourself" questions for every 3D lab.
// WHY: watching a simulation is passive; one quick question at the end makes the student recall and
// calculate (active learning). Where possible the question uses the SAME values the student just
// set on the sliders ("with v = 20 m/s and 45°, what was the range?"), so every try is different.
// FORMAT: QUIZ[templateId](params) -> [{ q, options: [..4], answer: index, explain }]
// FLOW: SimLab "🎯 Quick quiz" button -> SimQuiz.jsx shows these -> wrong answers go to the
//       revision deck (revision.js) so they come back after 1, 3, 7, 14, 21 days.
import { BY_Z, react } from './chem.js'

const r = (x, d = 2) => Number(x.toFixed(d))
// Build a 4-option question: the right value plus 3 believable wrong ones (common mistakes),
// shuffled with a fixed rule so the answer is not always in the same place.
function mcq(q, right, wrongs, unit = '', explain = '', digits = 2) {
  const fmt = (v) => (typeof v === 'number' ? `${r(v, digits)}${unit ? ` ${unit}` : ''}` : v)
  const uniq = []
  for (const v of [right, ...wrongs]) {
    const s = fmt(v)
    if (!uniq.includes(s)) uniq.push(s)
  }
  let k = 2
  while (uniq.length < 4) uniq.push(fmt(typeof right === 'number' ? right * (k++ + 0.5) : `None of these ${k++}`))
  const opts = uniq.slice(0, 4)
  const shift = Math.abs(Math.round(typeof right === 'number' ? right * 7 : q.length)) % 4
  const rotated = opts.map((_, i) => opts[(i + shift) % 4])
  return { q, options: rotated, answer: rotated.indexOf(opts[0]), explain }
}
const choice = (q, options, answer, explain) => ({ q, options, answer, explain })
const deg = (a) => (a * Math.PI) / 180

export const QUIZ = {
  projectile: ({ velocity: v, angle: a, gravity: g }) => {
    const R = (v * v * Math.sin(2 * deg(a))) / g
    const H = (v * v * Math.sin(deg(a)) ** 2) / (2 * g)
    return [
      mcq(`You launched at ${v} m/s and ${a}° with g = ${g} m/s². What was the range?`, R, [R * 2, (v * v * Math.sin(deg(a))) / g, R / 2], 'm',
        `Range R = v² sin 2θ / g = ${v}² × sin ${2 * a}° / ${g} ≈ ${r(R)} m.`),
      mcq(`And the maximum height?`, H, [H * 2, (v * v) / (2 * g), H / 2], 'm', `H = v² sin²θ / 2g ≈ ${r(H)} m.`),
      choice('Without air resistance, which angle gives the longest range?', ['30°', '45°', '60°', '90°'], 1, 'sin 2θ is largest (= 1) when 2θ = 90°, so θ = 45°. Angles θ and 90° − θ give the same range.'),
    ]
  },
  pendulum: ({ length: L, gravity: g }) => {
    const T = 2 * Math.PI * Math.sqrt(L / g)
    return [
      mcq(`With L = ${L} m and g = ${g} m/s², what is the time period (formula)?`, T, [2 * Math.PI * Math.sqrt(g / L), Math.PI * Math.sqrt(L / g), T * 2], 's', `T = 2π√(L/g) = ${r(T)} s.`),
      choice('If you hang a heavier bob (same length), the period…', ['increases', 'decreases', 'stays the same', 'becomes zero'], 2, 'T = 2π√(L/g) has no mass in it — the period does not depend on the mass of the bob.'),
      choice('To DOUBLE the period you must make the length…', ['2 times', '4 times', 'half', '√2 times'], 1, 'T ∝ √L, so 2T needs 4L.'),
    ]
  },
  spring: ({ mass: m, stiffness: k }) => {
    const T = 2 * Math.PI * Math.sqrt(m / k)
    return [
      mcq(`With m = ${m} kg and k = ${k} N/m, what is the period?`, T, [2 * Math.PI * Math.sqrt(k / m), T * 2, Math.sqrt(m / k)], 's', `T = 2π√(m/k) = ${r(T)} s.`),
      choice('A stiffer spring (bigger k) makes the oscillation…', ['slower', 'faster', 'unchanged', 'stop'], 1, 'Bigger k → smaller T = 2π√(m/k) → faster oscillation.'),
    ]
  },
  wave: ({ frequency: f, wavelength: l }) => [
    mcq(`Frequency ${f} Hz and wavelength ${l} m — what is the wave speed?`, f * l, [f / l, l / f, f + l], 'm/s', `v = f λ = ${f} × ${l} = ${r(f * l)} m/s.`),
    choice('In a transverse wave the particles move…', ['along the wave', 'perpendicular to the wave', 'in circles only', 'they do not move'], 1, 'Transverse = particles vibrate at right angles to the direction the wave travels.'),
  ],
  solar_system: () => [
    choice('Which planet takes the LONGEST to go round the Sun?', ['Earth', 'Jupiter', 'Mars', 'Neptune'], 3, 'Kepler\'s third law: T² ∝ r³ — the farthest planet (Neptune, ~165 years) is slowest.'),
    choice('Planets nearer the Sun move…', ['slower', 'faster', 'at the same speed', 'backwards'], 1, 'Gravity is stronger close to the Sun, so inner planets orbit faster.'),
  ],
  atom: ({ atomic_number: z }) => {
    const shells = [2, 8, 8, 2]
    let left = z
    const conf = []
    for (const s of shells) { if (left <= 0) break; conf.push(Math.min(s, left)); left -= s }
    const conf2 = [...conf]; if (conf2.length > 1) { conf2[conf2.length - 1]++; conf2[conf2.length - 2]-- }
    return [
      mcq(`What is the electron configuration of atomic number ${z}?`, conf.join(', '), [conf2.join(', '), [z].join(', '), [...conf].reverse().join(', ')], '', `Fill shells as 2, 8, 8, 2 → ${conf.join(', ')}.`),
      mcq(`How many valence electrons does it have?`, conf[conf.length - 1], [8 - conf[conf.length - 1], z, conf.length], '', 'Valence electrons = electrons in the outermost shell.', 0),
    ]
  },
  sorting: ({ algorithm }) => [
    choice('Bubble sort on n items needs about how many comparisons in the worst case?', ['n', 'n log n', 'n²', 'log n'], 2, 'Bubble sort compares neighbours again and again: about n²/2 → O(n²).'),
    choice(`The algorithm you watched (${['bubble', 'selection', 'insertion'][Math.round(algorithm)] || 'bubble'} sort) is best when the list is…`, ['already almost sorted', 'reversed', 'random', 'empty only'], 0, 'Insertion and bubble sort (with early stop) are fast on nearly sorted data.'),
  ],
  bst: ({ nodes }) => [
    choice('In a binary search tree, keys in the LEFT subtree are…', ['larger than the node', 'smaller than the node', 'equal to the node', 'random'], 1, 'Left < node < right — that is what makes searching fast.'),
    mcq(`A balanced BST with ${nodes} nodes needs about how many steps to search?`, Math.ceil(Math.log2(nodes + 1)), [nodes, Math.ceil(nodes / 2), 1], 'steps', 'Each step halves the search space → about log₂ n steps.', 0),
  ],
  lens: ({ focal_length: f, object_distance: u }) => {
    const v = (u * f) / (u - f)
    return [
      u > f
        ? mcq(`f = ${f} cm, object at ${u} cm. Where is the image (from the lens)?`, v, [u - f, f + u, (u * f) / (u + f)], 'cm', `1/v − 1/u = 1/f with u = −${u}: v = uf/(u − f) = ${r(v)} cm (real, other side).`, 1)
        : choice(`The object (${u} cm) is inside the focal length (${f} cm). The image is…`, ['real and inverted', 'virtual, erect and magnified', 'at infinity', 'not formed'], 1, 'Object inside F → virtual, erect, magnified image on the same side — a magnifying glass.'),
      choice('An object placed at 2F of a convex lens gives an image…', ['at F, tiny', 'at 2F, same size, inverted', 'beyond 2F, larger', 'virtual'], 1, 'Object at 2F → image at 2F on the other side, real, inverted and of the same size.'),
    ]
  },
  circuit: ({ voltage: V, resistance: R }) => {
    const I = V / (R + 2)
    return [
      mcq(`V = ${V} V, resistor ${R} Ω + bulb 2 Ω in series. Current?`, I, [V / R, V * (R + 2), V / 2], 'A', `I = V / (R + R_bulb) = ${V} / ${R + 2} = ${r(I)} A.`),
      choice('If you increase the resistance, the bulb becomes…', ['brighter', 'dimmer', 'the same', 'it explodes'], 1, 'More resistance → less current → less power I²R in the bulb.'),
    ]
  },
  gas: () => [
    choice('If you heat the gas at fixed volume, the pressure…', ['falls', 'rises', 'stays the same', 'becomes zero'], 1, 'Faster molecules hit the walls harder and more often: P ∝ T at constant V (Gay-Lussac).'),
    choice('If you halve the volume at the same temperature, the pressure becomes…', ['half', 'double', 'four times', 'the same'], 1, 'Boyle\'s law: PV = constant, so V/2 → 2P.'),
  ],
  molecule: () => [
    choice('What is the shape of a methane (CH₄) molecule?', ['Linear', 'Trigonal planar', 'Tetrahedral', 'Bent'], 2, 'Four bond pairs, no lone pair → tetrahedral, 109.5°.'),
    choice('Why is water bent and not linear?', ['O is heavy', 'two lone pairs push the bonds', 'H atoms repel', 'it is ionic'], 1, 'VSEPR: oxygen\'s two lone pairs repel the bond pairs → bent, about 104.5°.'),
  ],
  cell: ({ cell_type: c }) => [
    choice('Which of these is found ONLY in plant cells?', ['Nucleus', 'Mitochondria', 'Cell wall', 'Cell membrane'], 2, 'Plant cells have a cell wall, chloroplasts and a big vacuole; animal cells do not.'),
    choice(`Which organelle is called the "powerhouse of the cell"?`, ['Nucleus', 'Mitochondria', 'Ribosome', Math.round(c) ? 'Chloroplast' : 'Lysosome'], 1, 'Mitochondria release energy from food (respiration) as ATP.'),
  ],
  dna: ({ base_pairs: n }) => [
    choice('Adenine (A) always pairs with…', ['Guanine', 'Cytosine', 'Thymine', 'Uracil'], 2, 'A–T (2 hydrogen bonds) and G–C (3 hydrogen bonds).'),
    mcq(`This DNA has ${n} base pairs. How many nucleotides are in it?`, 2 * n, [n, n / 2, 4 * n], '', 'Each base pair has 2 nucleotides (one on each strand).', 0),
  ],
  ac_generator: ({ turns: N, field: B, speed: f }) => {
    const e0 = N * B * 0.02 * 2 * Math.PI * f
    return [
      mcq(`N = ${N}, B = ${B} T, A = 0.02 m², ${f} rev/s. What is the peak emf?`, e0, [N * B * 0.02 * f, e0 / Math.SQRT2, e0 * 2], 'V', `e₀ = NBAω = ${N} × ${B} × 0.02 × 2π × ${f} ≈ ${r(e0)} V.`),
      choice('The emf is MAXIMUM when the plane of the coil is…', ['perpendicular to the field', 'parallel to the field', 'at 45°', 'it never changes'], 1, 'Parallel to B: the flux is zero but changing fastest, so e = −dΦ/dt is largest.'),
      choice('What makes this generator give AC instead of DC?', ['the magnet', 'slip rings', 'split-ring commutator', 'the bulb'], 1, 'Slip rings keep each end of the coil on the same brush, so the current reverses every half turn (AC). A split ring would give DC.'),
    ]
  },
  transformer: ({ primary_turns: Np, secondary_turns: Ns, input_voltage: Vp }) => {
    const Vs = (Vp * Ns) / Np
    return [
      mcq(`Np = ${Np}, Ns = ${Ns}, Vp = ${Vp} V. What is Vs?`, Vs, [(Vp * Np) / Ns, Vp, Vp * Ns], 'V', `Vs/Vp = Ns/Np → Vs = ${Vp} × ${Ns}/${Np} = ${r(Vs)} V.`, 1),
      choice('Why doesn\'t a transformer work with a DC battery?', ['DC is too weak', 'DC gives no CHANGING flux', 'the core melts', 'it works fine'], 1, 'Induction needs a changing flux; steady DC makes a constant flux, so no emf is induced in the secondary.'),
      choice('A step-up transformer increases voltage. What happens to the current?', ['increases', 'decreases', 'stays same', 'becomes zero'], 1, 'Power is conserved (ideal): VpIp = VsIs, so higher voltage means lower current.'),
    ]
  },
  electrolysis: ({ electrolyte }) => (Math.round(electrolyte) === 1
    ? [
        choice('In copper refining, where does pure copper collect?', ['Anode', 'Cathode', 'At the bottom only', 'In the air'], 1, 'Cu²⁺ ions gain 2 electrons at the cathode (−) and deposit as copper.'),
        choice('What happens to the copper anode?', ['grows', 'dissolves slowly', 'turns to gas', 'nothing'], 1, 'Cu → Cu²⁺ + 2e⁻: the anode wears away while the cathode grows.'),
      ]
    : [
        choice('In electrolysis of water, the gas at the CATHODE (−) is…', ['Oxygen', 'Hydrogen', 'Chlorine', 'Carbon dioxide'], 1, 'H⁺ ions take electrons at the cathode: 2H⁺ + 2e⁻ → H₂.'),
        choice('Volume of hydrogen : oxygen collected is…', ['1 : 1', '1 : 2', '2 : 1', '4 : 1'], 2, 'Water is H₂O — two hydrogens for every oxygen, so H₂ : O₂ = 2 : 1 by volume.'),
        choice('Doubling the current for the same time makes the gas…', ['half', 'double', 'same', 'four times'], 1, 'Faraday\'s law: amount ∝ charge Q = I·t.'),
      ]),
  reaction: ({ element_a: a, element_b: b }) => {
    const res = react(Math.round(a), Math.round(b))
    const A = BY_Z[Math.round(a)] || BY_Z[11]
    const qs = []
    if (res.ok && res.formula) {
      const wrong = res.parts.length === 2 ? [`${res.parts[0][0]}${res.parts[1][0]}`, `${res.parts[1][0]}${res.parts[0][0]}₂`, `${res.parts[0][0]}₂${res.parts[1][0]}₃`] : ['H', 'H₃', 'H₄']
      qs.push(mcq(`${res.A.name} + ${res.B.name}: what is the formula of the product?`, res.formula, wrong, '', res.why))
      qs.push(choice('What kind of bond forms?', ['Ionic (electron transfer)', 'Covalent (electron sharing)', 'Metallic', 'No bond'], res.ionic ? 0 : 1, res.type))
    } else {
      qs.push(choice(`Why don't ${res.A.name} and ${res.B.name} react?`, ['They are too heavy', res.why, 'They are liquids', 'They are the same colour'], 1, res.see))
    }
    qs.push(mcq(`What is the valency of ${A.name}?`, A.valency, [A.valency + 1, 8 - A.valency || 4, A.z], '', `${A.name} ${A.kind === 'noble' ? 'has a full shell (valency 0)' : `uses ${A.valency} electron(s) to bond`}.`, 0))
    return qs
  },
  cell_division: ({ division, pairs }) => {
    const n = Math.round(pairs)
    return Math.round(division) === 1
      ? [
          mcq(`A cell with ${2 * n} chromosomes undergoes meiosis. Each final cell has…`, n, [2 * n, 4 * n, n / 2 || 1], 'chromosomes', 'Meiosis halves the number: 2n → n. That is why gametes are haploid.', 0),
          choice('How many cells does meiosis make from one cell?', ['1', '2', '4', '8'], 2, 'Two divisions (meiosis I and II) → 4 cells.'),
          choice('In which phase do HOMOLOGOUS chromosomes separate?', ['Anaphase I', 'Anaphase II', 'Prophase I', 'Telophase II'], 0, 'Anaphase I separates homologues; anaphase II separates sister chromatids.'),
        ]
      : [
          mcq(`A cell with ${2 * n} chromosomes undergoes mitosis. Each daughter cell has…`, 2 * n, [n, 4 * n, n + 1], 'chromosomes', 'Mitosis keeps the number the same (2n → 2n): daughter cells are identical.', 0),
          choice('In which phase do chromosomes line up at the centre?', ['Prophase', 'Metaphase', 'Anaphase', 'Telophase'], 1, 'Metaphase: chromosomes line up on the metaphase plate.'),
          choice('Sister chromatids move to opposite poles in…', ['Prophase', 'Metaphase', 'Anaphase', 'Interphase'], 2, 'Anaphase: centromeres split and chromatids are pulled apart.'),
        ]
  },
  heart: ({ heart_rate: hr, stroke_volume: sv }) => [
    mcq(`Heart rate ${hr} bpm, stroke volume ${sv} mL. Cardiac output?`, (hr * sv) / 1000, [(hr + sv) / 1000, (hr * sv) / 100, hr / sv], 'L/min', `Cardiac output = HR × SV = ${hr} × ${sv} mL = ${r((hr * sv) / 1000)} L/min.`),
    choice('Which chamber pumps oxygen-rich blood to the whole body?', ['Right atrium', 'Right ventricle', 'Left atrium', 'Left ventricle'], 3, 'The left ventricle has the thickest wall — it pumps into the aorta to the whole body.'),
    choice('Blood going from the heart to the LUNGS travels in the…', ['aorta', 'pulmonary artery', 'pulmonary vein', 'vena cava'], 1, 'The pulmonary artery carries deoxygenated blood from the right ventricle to the lungs.'),
  ],
}

export function quizFor(templateId, params) {
  const fn = QUIZ[templateId]
  try { return fn ? fn(params) : [] } catch { return [] }
}
