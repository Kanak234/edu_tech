// index.js — map from template id (same ids as backend/app/simulations.py) to its 3D code.
// To add a simulation: write sims/<id>.js, add it here AND in simulations.py SIM_CATALOG.
import projectile from './projectile.js'
import pendulum from './pendulum.js'
import spring from './spring.js'
import wave from './wave.js'
import solar_system from './solar_system.js'
import atom from './atom.js'
import sorting from './sorting.js'
import bst from './bst.js'
import lens from './lens.js'
import circuit from './circuit.js'
import gas from './gas.js'
import molecule from './molecule.js'
import cell from './cell.js'
import dna from './dna.js'
import ac_generator from './ac_generator.js'
import transformer from './transformer.js'
import electrolysis from './electrolysis.js'
import reaction from './reaction.js'
import cell_division from './cell_division.js'
import heart from './heart.js'

export const TEMPLATES = {
  projectile, pendulum, spring, wave, lens, circuit, ac_generator, transformer, solar_system,
  atom, gas, molecule, reaction, electrolysis, cell, dna, cell_division, heart, sorting, bst,
}
