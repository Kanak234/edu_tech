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

export const TEMPLATES = { projectile, pendulum, spring, wave, solar_system, atom, sorting, bst }
