// chem.js — the small chemistry "brain" behind the Periodic Table reaction lab.
// WHY rules instead of a huge reaction database: with ~26 school elements, a few textbook rules
// (valency cross-over, metal + non-metal = ionic, non-metal + non-metal = covalent, noble gases
// don't react) give the correct Class 8–10 answer for almost every pair. Famous reactions that
// break the simple rule (SO₂, NO, FeS, brass …) are listed in SPECIAL so they come out right too.
// FLOW: PeriodicPicker.jsx (click 2 elements) -> params.element_a / element_b (atomic numbers)
//       -> reaction.js calls react(a, b) -> gets formula, balanced equation, type, what you see.

// [Z, symbol, name, period, group, kind, valency, electronegativity, colour]
// kind: alkali | alkaline | metal (other/transition) | metalloid | nonmetal | halogen | noble
// valency = number of electrons given (metals) or needed / shared (non-metals) in school chemistry.
const RAW = [
  [1, 'H', 'Hydrogen', 1, 1, 'nonmetal', 1, 2.2, '#f8fafc'],
  [2, 'He', 'Helium', 1, 18, 'noble', 0, 0, '#a5f3fc'],
  [3, 'Li', 'Lithium', 2, 1, 'alkali', 1, 0.98, '#c084fc'],
  [4, 'Be', 'Beryllium', 2, 2, 'alkaline', 2, 1.57, '#a3e635'],
  [5, 'B', 'Boron', 2, 13, 'metalloid', 3, 2.04, '#fda4af'],
  [6, 'C', 'Carbon', 2, 14, 'nonmetal', 4, 2.55, '#475569'],
  [7, 'N', 'Nitrogen', 2, 15, 'nonmetal', 3, 3.04, '#3b82f6'],
  [8, 'O', 'Oxygen', 2, 16, 'nonmetal', 2, 3.44, '#ef4444'],
  [9, 'F', 'Fluorine', 2, 17, 'halogen', 1, 3.98, '#bef264'],
  [10, 'Ne', 'Neon', 2, 18, 'noble', 0, 0, '#67e8f9'],
  [11, 'Na', 'Sodium', 3, 1, 'alkali', 1, 0.93, '#a78bfa'],
  [12, 'Mg', 'Magnesium', 3, 2, 'alkaline', 2, 1.31, '#86efac'],
  [13, 'Al', 'Aluminium', 3, 13, 'metal', 3, 1.61, '#cbd5e1'],
  [14, 'Si', 'Silicon', 3, 14, 'metalloid', 4, 1.9, '#d4a373'],
  [15, 'P', 'Phosphorus', 3, 15, 'nonmetal', 3, 2.19, '#fb923c'],
  [16, 'S', 'Sulphur', 3, 16, 'nonmetal', 2, 2.58, '#facc15'],
  [17, 'Cl', 'Chlorine', 3, 17, 'halogen', 1, 3.16, '#4ade80'],
  [18, 'Ar', 'Argon', 3, 18, 'noble', 0, 0, '#22d3ee'],
  [19, 'K', 'Potassium', 4, 1, 'alkali', 1, 0.82, '#8b5cf6'],
  [20, 'Ca', 'Calcium', 4, 2, 'alkaline', 2, 1.0, '#4ade80'],
  [26, 'Fe', 'Iron', 4, 8, 'metal', 3, 1.83, '#b45309'],
  [29, 'Cu', 'Copper', 4, 11, 'metal', 2, 1.9, '#f97316'],
  [30, 'Zn', 'Zinc', 4, 12, 'metal', 2, 1.65, '#94a3b8'],
  [47, 'Ag', 'Silver', 5, 11, 'metal', 1, 1.93, '#e2e8f0'],
  [53, 'I', 'Iodine', 5, 17, 'halogen', 1, 2.66, '#7e22ce'],
]

export const ELEMENTS = RAW.map(([z, sym, name, period, group, kind, valency, en, color]) =>
  ({ z, sym, name, period, group, kind, valency, en, color }))
export const BY_Z = Object.fromEntries(ELEMENTS.map((e) => [e.z, e]))

// Elements that exist as two-atom molecules (H₂, O₂ …) — needed to balance equations correctly.
const DIATOMIC = new Set(['H', 'N', 'O', 'F', 'Cl', 'I'])
const isMetal = (e) => ['alkali', 'alkaline', 'metal'].includes(e.kind)
const ANION_NAME = { O: 'oxide', Cl: 'chloride', F: 'fluoride', S: 'sulphide', N: 'nitride', P: 'phosphide', I: 'iodide', H: 'hydride' }

// Reactions where the simple valency rule gives the wrong textbook answer.
// key "A+B" (sorted symbols) -> [formula parts [[sym, count], …], name, what-you-see]
const SPECIAL = {
  'O+S': [[['S', 1], ['O', 2]], 'Sulphur dioxide', 'Sulphur burns with a blue flame and gives a choking gas (acid rain gas).'],
  'N+O': [[['N', 1], ['O', 1]], 'Nitric oxide', 'Happens only at very high temperature, e.g. lightning or car engines.'],
  'Fe+S': [[['Fe', 1], ['S', 1]], 'Iron(II) sulphide', 'Heated iron filings and sulphur glow and form a black solid — no longer magnetic.'],
  'O+P': [[['P', 2], ['O', 5]], 'Phosphorus pentoxide', 'Phosphorus catches fire in air with dense white smoke — it is stored under water.'],
  'Cl+O': [[['Cl', 2], ['O', 1]], 'Dichlorine monoxide', 'Not formed directly in school labs — shown only as the valency rule.'],
  'Cu+Zn': [null, 'Brass (alloy)', 'Metals don\'t react with each other — melted together they mix into brass, an alloy.'],
}
const FAMOUS = {
  'Cl+Na': 'Sodium burns in chlorine with a bright yellow flame — the product is common table salt.',
  'Mg+O': 'Magnesium ribbon burns with a dazzling white light and leaves white ash (MgO).',
  'H+O': 'A mixture of hydrogen and oxygen explodes with a "pop" — the product is water.',
  'Fe+O': 'Iron slowly combines with oxygen (and moisture) — this is rusting.',
  'C+O': 'Carbon burns in plenty of oxygen to give carbon dioxide — what happens when coal burns.',
  'H+N': 'Haber process: makes ammonia for fertilisers (needs iron catalyst, 450 °C, high pressure).',
  'Cu+O': 'Copper turns black on heating in air — a layer of copper oxide forms.',
  'Cl+H': 'Hydrogen and chlorine react in sunlight — hydrogen chloride gas dissolves in water as hydrochloric acid.',
  'C+H': 'Methane — the main gas in CNG and biogas.',
  'Ca+O': 'Calcium burns with a brick-red flame giving quicklime (CaO).',
  'K+Cl': 'Potassium reacts even faster than sodium, with a lilac flame.',
}

const gcd = (a, b) => (b ? gcd(b, a % b) : Math.abs(a))

// Balance  a·A + b·B → c·(AxBy)  remembering that diatomic elements come as A₂.
function balance(A, x, B, y) {
  const dA = DIATOMIC.has(A.sym) ? 2 : 1
  const dB = DIATOMIC.has(B.sym) ? 2 : 1
  // smallest c so that c·x is a multiple of dA and c·y is a multiple of dB
  let c = 1
  while ((c * x) % dA || (c * y) % dB) c++
  const a = (c * x) / dA
  const b = (c * y) / dB
  const g = gcd(gcd(a, b), c)
  return { a: a / g, b: b / g, c: c / g, dA, dB }
}

const SUB = '₀₁₂₃₄₅₆₇₈₉'
const SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹'
const sup = (n) => (n === 1 ? '' : String(n).split('').map((d) => SUP[+d]).join(''))
const sub = (n) => (n === 1 ? '' : String(n).split('').map((d) => SUB[+d]).join(''))
export const formulaText = (parts) => parts.map(([s, n]) => s + sub(n)).join('')
const coef = (n) => (n === 1 ? '' : `${n}`)

// Main function: what happens when element a meets element b?
export function react(zA, zB) {
  let A = BY_Z[zA] || BY_Z[11]
  let B = BY_Z[zB] || BY_Z[17]
  const key = [A.sym, B.sym].sort().join('+')
  const none = (why, see) => ({ ok: false, A, B, type: 'No reaction', why, see, equation: `${A.sym} + ${B.sym} → no reaction` })

  // 1) Noble gases have a full outer shell (stable octet / duplet).
  if (A.kind === 'noble' || B.kind === 'noble') {
    const n = A.kind === 'noble' ? A : B
    return none(`${n.name} is a noble gas: its outer shell is already full, so it does not share or exchange electrons.`, 'Nothing happens — that is why argon is used inside bulbs.')
  }
  // 2) Same element twice.
  if (A.z === B.z) {
    if (DIATOMIC.has(A.sym)) {
      return { ok: true, A, B, parts: [[A.sym, 2]], product: `${A.name} molecule`, type: 'Covalent bond (same atoms)',
        equation: `${A.sym} + ${A.sym} → ${A.sym}₂`, coeffs: { a: 2, b: 0, c: 1, dA: 1, dB: 1 }, ionic: false,
        why: `Two ${A.name} atoms share electrons so that both get a full outer shell. That is why ${A.name.toLowerCase()} gas is ${A.sym}₂.`,
        see: `${A.name} gas in nature is always made of ${A.sym}₂ molecules.` }
    }
    return none('Atoms of the same element do not make a new compound.', isMetal(A) ? 'Metal atoms stay together by metallic bonding — still the same metal.' : 'Still the same element.')
  }
  const special = SPECIAL[key]
  // 3) Two metals: no chemical reaction, at most an alloy.
  if (isMetal(A) && isMetal(B)) {
    return none('Both are metals — both want to GIVE electrons, nobody takes them, so no compound forms.', special ? special[2] : 'Melted together, metals can only mix to form an alloy.')
  }

  let parts, product, ionic
  if (special && special[0]) {
    parts = special[0]
    product = special[1]
    ionic = isMetal(A) || isMetal(B)
  } else {
    // Order: the less electronegative (metal / electron giver) is written first.
    if (B.en < A.en) [A, B] = [B, A]
    // Chemists write NH₃, CH₄, SiH₄, PH₃ (not H₃N): with these, H goes second.
    if (A.sym === 'H' && ['C', 'N', 'Si', 'P', 'B'].includes(B.sym)) [A, B] = [B, A]
    ionic = isMetal(A)
    if (ionic && !ANION_NAME[B.sym]) {
      return none(`${A.name} and ${B.name} do not form a simple school-level compound.`, 'Only possible at very high temperatures (not shown).')
    }
    if ((B.sym === 'H' && isMetal(A)) || (A.sym === 'H' && isMetal(B))) {
      // Hydrides only with very reactive metals (alkali / alkaline earth)
      const metal = isMetal(A) ? A : B
      if (!['alkali', 'alkaline'].includes(metal.kind)) return none(`${metal.name} does not react with hydrogen in school conditions.`, 'Nothing happens.')
    }
    if (A.kind === 'metalloid' && B.kind === 'metalloid') return none('Two metalloids do not form a simple compound.', 'Nothing happens.')
    // Cross-over the valencies: A has valency vA, B has vB  →  A_vB B_vA, then simplify.
    const g = gcd(A.valency, B.valency)
    parts = [[A.sym, B.valency / g], [B.sym, A.valency / g]]
    // Iron and copper can have two valencies; the Roman numeral tells which one is used here.
    const roman = { Fe: '(III)', Cu: '(II)' }[A.sym] || ''
    product = ionic ? `${A.name}${roman} ${ANION_NAME[B.sym]}` : null
  }
  // keep the parts in the same order as A, B for animation
  const [first, second] = parts
  const P = BY_Z[ELEMENTS.find((e) => e.sym === first[0]).z]
  const Q = BY_Z[ELEMENTS.find((e) => e.sym === second[0]).z]
  const co = balance(P, first[1], Q, second[1])
  const lhs = `${coef(co.a)}${P.sym}${co.dA === 2 ? '₂' : ''} + ${coef(co.b)}${Q.sym}${co.dB === 2 ? '₂' : ''}`
  const formula = formulaText(parts)
  const names = { HI: 'Hydrogen iodide', PH3: 'Phosphine', BH3: 'Borane', SiH4: 'Silane', H2O: 'Water', NH3: 'Ammonia', CH4: 'Methane', CO2: 'Carbon dioxide', HCl: 'Hydrogen chloride', HF: 'Hydrogen fluoride',
    H2S: 'Hydrogen sulphide', SiO2: 'Silicon dioxide (sand)', B2O3: 'Boron trioxide', CCl4: 'Carbon tetrachloride', OF2: 'Oxygen difluoride' }
  const plain = parts.map(([s, n]) => s + (n > 1 ? n : '')).join('')
  product = product || names[plain] || formula
  const why = ionic
    ? `${P.name} (metal) GIVES ${P.valency} electron${P.valency > 1 ? 's' : ''} per atom and ${Q.name} TAKES them. Opposite ions (${P.sym}${sup(P.valency)}⁺ and ${Q.sym}${sup(Q.valency)}⁻) attract → ionic bond. Valency cross-over gives ${formula}.`
    : `Both are non-metals, so they SHARE electrons (covalent bond). ${P.sym} has valency ${P.valency}, ${Q.sym} has valency ${Q.valency} → ${formula}.`
  return {
    ok: true, A: P, B: Q, parts, product, formula, ionic, coeffs: co,
    type: ionic ? 'Ionic bond (electron transfer)' : 'Covalent bond (electron sharing)',
    equation: `${lhs} → ${coef(co.c)}${formula}`,
    why, see: FAMOUS[key] || (special && special[2]) || (ionic ? 'Usually forms a solid crystal with a high melting point.' : 'Forms molecules — often a gas or liquid at room temperature.'),
  }
}
