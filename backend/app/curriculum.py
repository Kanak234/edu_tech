"""
curriculum.py — Class 6–12 topic library (CBSE / NCERT syllabus) + "study pack from a topic".

WHY: students should not have to hunt for what to study. They pick Class → Subject → Topic and get:
  - an AI study pack for that topic (notes, quiz, mind map, 3D lab) — works with Gemini, falls back
    to Nemotron (text-only task), and in demo/offline mode builds a pack from the built-in key points;
  - the matching 3D lab (if one exists);
  - "Ask a question" on any topic → AI answer grounded in that topic (POST /api/doubt with lesson_id "topic:<id>");
  - links to OFFICIAL free textbooks (ncert.nic.in, DIKSHA). We only link — we never copy content.

NOTE ON NAMES: topics are named by concept (e.g. "Gravitation"), not by chapter number, because
NCERT renumbers/renames chapters when books are revised (Class 6–8 "Curiosity" books are new).

FLOW: GET /api/curriculum -> list_topics() ; POST /api/topic -> study_pack(topic_id)
"""

from __future__ import annotations

import random
import time
from typing import Any

from . import gemini, visual
from .config import settings
from .lecture import LANGUAGE_RULES, LectureError, normalize
from .schemas import LectureAI
from .simulations import catalog_for_prompt
from .storage import get_store

COLLECTION = "topics"
NCERT_TEXTBOOKS = "https://ncert.nic.in/textbook.php"
DIKSHA = "https://diksha.gov.in"


def _t(cls: int, subject: str, title: str, lab: str | None, points: str, year: str | None = None) -> dict[str, Any]:
    slug = f"c{cls}-{subject[:4].lower()}-" + "".join(ch if ch.isalnum() else "-" for ch in title.lower()).strip("-")
    # `year` = a key of the Time Map (e.g. "1600", "bc323") to open history topics on the world map
    return {"id": slug[:80], "cls": cls, "subject": subject, "title": title, "lab": lab, "year": year,
            "points": [p.strip() for p in points.split("|") if p.strip()]}


# (class, subject, topic, 3D lab id or None, "key point | key point")
TOPICS: list[dict[str, Any]] = [
    # ----------------------------- Class 6 -----------------------------
    _t(6, "Science", "Diversity in the Living World", None, "Plants and animals are grouped by shared features such as root type (tap/fibrous) and leaf venation | Habitats (desert, aquatic, mountain) shape the adaptations living things have"),
    _t(6, "Science", "Food and a Healthy Body", None, "Nutrients: carbohydrates and fats give energy, proteins build the body, vitamins and minerals protect | A balanced diet has all nutrients plus roughage and water; lack of nutrients causes deficiency diseases"),
    _t(6, "Science", "Exploring Magnets", None, "Every magnet has a north and a south pole; like poles repel and unlike poles attract | A freely suspended magnet always points north–south, which is how a compass works"),
    _t(6, "Science", "Measurement of Length and Motion", "projectile", "The SI unit of length is the metre; measuring means comparing with a standard unit | Motion can be linear, circular or periodic (like a pendulum)"),
    _t(6, "Science", "Materials Around Us", None, "Materials differ in hardness, solubility, transparency and whether they float or sink | We choose a material for an object based on the properties needed"),
    _t(6, "Science", "Temperature and its Measurement", "gas", "Temperature tells how hot or cold something is; it is measured with a thermometer in °C | Normal human body temperature is about 37 °C; a clinical thermometer reads roughly 35–42 °C"),
    _t(6, "Science", "States of Water and the Water Cycle", "gas", "Water exists as solid (ice), liquid and gas (water vapour); heating causes melting and evaporation | Evaporation, condensation and precipitation together form the water cycle"),
    _t(6, "Science", "Methods of Separation", None, "Handpicking, sieving, winnowing, sedimentation, decantation, filtration and evaporation separate mixtures | The method depends on differences in size, weight or solubility of the components"),
    _t(6, "Science", "Characteristics of Living Creatures", "cell", "Living things grow, breathe, need food, respond to stimuli, excrete and reproduce | The life cycle shows the stages a living thing passes through (e.g. egg → larva → pupa → adult)"),
    _t(6, "Science", "Beyond Earth: Stars and the Solar System", "solar_system", "The Sun is a star; eight planets revolve around it in fixed paths called orbits | Constellations are patterns of stars; the Moon is Earth's natural satellite"),
    _t(6, "Maths", "Patterns in Mathematics", None, "Number sequences such as odd numbers, square numbers and triangular numbers follow rules | The sum of the first n odd numbers equals n²"),
    _t(6, "Maths", "Lines and Angles", None, "A line extends endlessly, a ray has one end point and a line segment has two | Angles are acute (<90°), right (90°), obtuse (90°–180°) or straight (180°)"),
    _t(6, "Maths", "Fractions", None, "A fraction shows parts of a whole; equivalent fractions name the same amount (1/2 = 2/4) | To add unlike fractions, first convert them to a common denominator"),
    _t(6, "Maths", "Perimeter and Area", None, "Perimeter is the boundary length; for a rectangle P = 2(l + b) | Area is the surface covered; for a rectangle A = l × b, for a square A = side²"),
    # ----------------------------- Class 7 -----------------------------
    _t(7, "Science", "Acids, Bases and Neutral Substances", None, "Acids taste sour and turn blue litmus red; bases taste bitter, feel soapy and turn red litmus blue | Neutralisation: an acid and a base react to form salt and water"),
    _t(7, "Science", "Electricity: Circuits and Components", "circuit", "Current flows only in a closed circuit; a switch opens or closes it | Conductors (metals) let current pass; insulators (rubber, plastic) do not"),
    _t(7, "Science", "Metals and Non-metals", "reaction", "Metals are lustrous, malleable, ductile and good conductors; non-metals are mostly dull and brittle | Many metals react with oxygen to form basic oxides; non-metals form acidic oxides"),
    _t(7, "Science", "Physical and Chemical Changes", None, "In a physical change no new substance forms (melting, cutting) and it is often reversible | In a chemical change new substances form (rusting, burning), often with heat, light or gas"),
    _t(7, "Science", "Heat Transfer in Nature", "gas", "Heat moves by conduction (solids), convection (liquids and gases) and radiation (no medium needed) | Sea and land breezes are caused by convection currents"),
    _t(7, "Science", "Measurement of Time and Motion", "pendulum", "A simple pendulum's time period depends on its length, not on the mass of the bob | Speed = distance ÷ time; its SI unit is metre per second"),
    _t(7, "Science", "Life Processes in Animals", "heart", "Animals take in food by ingestion and break it down by digestion; nutrients are absorbed in the small intestine | Respiration releases energy from food; breathing moves air in and out of the lungs"),
    _t(7, "Science", "Life Processes in Plants", "cell", "Photosynthesis: leaves use sunlight, chlorophyll, carbon dioxide and water to make glucose and release oxygen | Water travels up through xylem; food is carried through phloem"),
    _t(7, "Science", "Light: Shadows and Reflection", "lens", "Light travels in straight lines, so opaque objects form shadows | A plane mirror forms an image that is erect, the same size and laterally inverted"),
    _t(7, "Science", "Earth, Moon and the Sun", "solar_system", "Earth's rotation on its axis causes day and night; revolution around the Sun with a tilted axis causes seasons | Phases of the Moon and eclipses happen due to the relative positions of the Sun, Earth and Moon"),
    _t(7, "Maths", "Integers", None, "Integers are …, −2, −1, 0, 1, 2, …; adding a negative number is the same as subtracting | The product of two negative integers is positive"),
    _t(7, "Maths", "Simple Equations", None, "An equation is balanced: doing the same operation on both sides keeps it true | To solve, isolate the variable step by step (e.g. 2x + 3 = 11 → x = 4)"),
    _t(7, "Maths", "Triangles and their Properties", None, "The angles of a triangle add up to 180° | Pythagoras: in a right triangle, hypotenuse² = sum of squares of the other two sides"),
    _t(7, "Maths", "Ratio and Percentage", None, "A ratio compares two quantities of the same kind; equal ratios form a proportion | Percentage means per hundred: x% of y = (x/100) × y"),
    # ----------------------------- Class 8 -----------------------------
    _t(8, "Science", "Microorganisms: the Invisible Living World", "cell", "Microorganisms include bacteria, fungi, protozoa, algae and viruses; most are seen only under a microscope | Some are useful (curd, antibiotics, nitrogen fixation) and some cause diseases"),
    _t(8, "Science", "Cell Structure", "cell", "The cell is the basic unit of life; it has a cell membrane, cytoplasm and nucleus | Plant cells also have a cell wall, chloroplasts and a large vacuole"),
    _t(8, "Science", "Force and Pressure", None, "A force is a push or pull that can change speed, direction or shape | Pressure = force ÷ area, so a sharp knife cuts better than a blunt one"),
    _t(8, "Science", "Friction", None, "Friction opposes relative motion between surfaces and produces heat | It can be reduced with lubricants, ball bearings and streamlined shapes"),
    _t(8, "Science", "Sound", "wave", "Sound is produced by vibrations and needs a medium; it cannot travel through vacuum | Loudness depends on amplitude and pitch depends on frequency"),
    _t(8, "Science", "Electric Current and its Effects", "circuit", "Electric current has heating, magnetic and chemical effects | Electroplating uses the chemical effect of current to coat one metal on another"),
    _t(8, "Science", "Light and Reflection", "lens", "Laws of reflection: angle of incidence equals angle of reflection, and both rays and the normal lie in one plane | Regular reflection happens from smooth surfaces and diffused reflection from rough ones"),
    _t(8, "Science", "Combustion and Flame", None, "Combustion needs fuel, oxygen (air) and heating to the ignition temperature | A good fuel has high calorific value, is cheap and burns without much pollution"),
    _t(8, "Science", "Reproduction in Animals", None, "Sexual reproduction joins male and female gametes (fertilisation) to form a zygote | Asexual reproduction like budding (Hydra) and binary fission (Amoeba) needs only one parent"),
    _t(8, "Science", "Stars and the Solar System", "solar_system", "Planets orbit the Sun; inner planets are rocky and outer planets are gas giants | Artificial satellites are used for weather forecasting, communication and remote sensing"),
    _t(8, "Maths", "Rational Numbers", None, "A rational number can be written as p/q with integers p, q and q ≠ 0 | Between any two rational numbers there are infinitely many rational numbers"),
    _t(8, "Maths", "Linear Equations in One Variable", None, "A linear equation has the highest power of the variable equal to 1 | Move terms across the equals sign by changing their sign, then solve"),
    _t(8, "Maths", "Squares, Square Roots and Exponents", None, "A perfect square is a number like 1, 4, 9, 16; √ undoes squaring | Laws of exponents: aᵐ × aⁿ = aᵐ⁺ⁿ and a⁰ = 1"),
    _t(8, "Maths", "Mensuration", None, "Area of a trapezium = ½ × (sum of parallel sides) × height | Volume of a cuboid = l × b × h and of a cylinder = πr²h"),
    # ----------------------------- Class 9 -----------------------------
    _t(9, "Science", "Matter in Our Surroundings", "gas", "Matter is made of particles that have space between them, attract each other and are always moving | Changing temperature or pressure can change the state of matter; evaporation causes cooling"),
    _t(9, "Science", "Is Matter Around Us Pure?", None, "A pure substance has one kind of particle; a mixture has two or more and can be separated physically | Solutions, suspensions and colloids differ in particle size (colloids show the Tyndall effect)"),
    _t(9, "Science", "Atoms and Molecules", "molecule", "Laws of chemical combination: conservation of mass and constant proportions | A mole contains 6.022 × 10²³ particles (Avogadro number)"),
    _t(9, "Science", "Structure of the Atom", "atom", "An atom has a nucleus (protons + neutrons) with electrons in shells K, L, M… | Shell capacity is 2n²; valence electrons decide how an atom combines"),
    _t(9, "Science", "The Fundamental Unit of Life (Cell)", "cell", "Cells were discovered by Robert Hooke; all living things are made of cells | Organelles: nucleus (control), mitochondria (energy), ribosomes (proteins), chloroplasts (photosynthesis)"),
    _t(9, "Science", "Tissues", None, "Plant tissues are meristematic (dividing) and permanent (simple and complex: xylem, phloem) | Animal tissues are epithelial, connective, muscular and nervous"),
    _t(9, "Science", "Motion", "projectile", "Uniform motion covers equal distances in equal times; velocity is speed in a given direction | Equations of motion: v = u + at, s = ut + ½at², v² = u² + 2as"),
    _t(9, "Science", "Force and Laws of Motion", "projectile", "Newton's first law: a body keeps its state of rest or uniform motion unless a force acts (inertia) | Second law: F = ma; third law: every action has an equal and opposite reaction"),
    _t(9, "Science", "Gravitation", "solar_system", "Universal law of gravitation: F = G m₁m₂ / r² | Acceleration due to gravity on Earth is about 9.8 m/s²; weight W = mg"),
    _t(9, "Science", "Work and Energy", "pendulum", "Work W = F × s; energy is the capacity to do work, measured in joules | Kinetic energy = ½mv², potential energy = mgh; total mechanical energy is conserved"),
    _t(9, "Science", "Sound (Waves)", "wave", "Sound travels as longitudinal waves of compressions and rarefactions | Speed v = frequency × wavelength; human hearing range is about 20 Hz to 20 kHz"),
    _t(9, "Maths", "Number Systems", None, "Real numbers include rational and irrational numbers like √2 and π | Irrational numbers have non-terminating, non-repeating decimals"),
    _t(9, "Maths", "Polynomials", None, "The degree is the highest power of the variable; a linear polynomial has degree 1 | Remainder theorem: p(x) divided by (x − a) leaves remainder p(a)"),
    _t(9, "Maths", "Coordinate Geometry", None, "A point is located by (x, y); the axes divide the plane into four quadrants | The origin is (0, 0); signs of x and y tell the quadrant"),
    _t(9, "Maths", "Linear Equations in Two Variables", None, "ax + by + c = 0 has infinitely many solutions | Its graph is a straight line"),
    _t(9, "Maths", "Lines and Angles", None, "Vertically opposite angles are equal; a linear pair adds to 180° | When a transversal cuts parallel lines, alternate interior angles are equal"),
    _t(9, "Maths", "Triangles and Congruence", None, "Congruence rules: SAS, ASA, AAS, SSS and RHS | Angles opposite equal sides of a triangle are equal"),
    _t(9, "Maths", "Quadrilaterals and Circles", None, "Opposite sides and angles of a parallelogram are equal and its diagonals bisect each other | Equal chords of a circle subtend equal angles at the centre; the angle in a semicircle is 90°"),
    _t(9, "Maths", "Heron's Formula", None, "Area = √(s(s − a)(s − b)(s − c)) where s = (a + b + c)/2 | Useful when the height of a triangle is not known"),
    _t(9, "Maths", "Surface Areas and Volumes", None, "Sphere: surface area 4πr², volume (4/3)πr³ | Cone: volume (1/3)πr²h, curved surface area πrl"),
    _t(9, "Maths", "Statistics", None, "Data can be shown in bar graphs, histograms and frequency polygons | Mean = sum of observations ÷ number of observations"),
    # ----------------------------- Class 10 ----------------------------
    _t(10, "Science", "Chemical Reactions and Equations", "reaction", "A balanced equation has equal atoms of each element on both sides (law of conservation of mass) | Types: combination, decomposition, displacement, double displacement and redox reactions"),
    _t(10, "Science", "Acids, Bases and Salts", None, "pH below 7 is acidic, 7 is neutral and above 7 is basic | Acid + base → salt + water; e.g. HCl + NaOH → NaCl + H₂O"),
    _t(10, "Science", "Metals and Non-metals", "reaction", "The reactivity series ranks metals; a more reactive metal displaces a less reactive one from its salt | Ionic compounds form by electron transfer and have high melting points"),
    _t(10, "Science", "Carbon and its Compounds", "molecule", "Carbon forms covalent bonds and shows catenation and tetravalency | Methane CH₄ is tetrahedral; homologous series differ by a –CH₂– unit"),
    _t(10, "Science", "Life Processes", "heart", "Nutrition, respiration, transportation and excretion keep organisms alive | Aerobic respiration: glucose + oxygen → carbon dioxide + water + energy (ATP)"),
    _t(10, "Science", "Control and Coordination", None, "The nervous system carries messages as electrical impulses; reflex actions are controlled by the spinal cord | Hormones from endocrine glands (e.g. insulin, thyroxine) coordinate body functions"),
    _t(10, "Science", "How do Organisms Reproduce?", "cell_division", "Asexual methods: fission, budding, fragmentation, vegetative propagation | Sexual reproduction creates variation by combining DNA from two parents"),
    _t(10, "Science", "Heredity", "dna", "Mendel's experiments with pea plants showed dominant and recessive traits (3:1 in F2) | Sex in humans is decided by the father's sex chromosome (X or Y)"),
    _t(10, "Science", "Light: Reflection and Refraction", "lens", "Lens formula 1/v − 1/u = 1/f and magnification m = v/u | Refractive index n = c/v; power of a lens P = 1/f (in dioptres, f in metres)"),
    _t(10, "Science", "The Human Eye and the Colourful World", "lens", "The eye lens forms a real, inverted image on the retina; myopia is corrected with a concave lens and hypermetropia with a convex lens | White light disperses into seven colours through a prism"),
    _t(10, "Science", "Electricity", "circuit", "Ohm's law V = IR; resistances add in series and their reciprocals add in parallel | Power P = VI = I²R; energy is billed in kilowatt-hours"),
    _t(10, "Science", "Magnetic Effects of Electric Current", "ac_generator", "A current-carrying wire produces a magnetic field (right-hand thumb rule) | Fleming's left-hand rule gives the force direction on a conductor, as used in electric motors"),
    _t(10, "Maths", "Real Numbers", None, "Fundamental theorem of arithmetic: every composite number has a unique prime factorisation | HCF × LCM = product of two numbers; √2, √3 are irrational"),
    _t(10, "Maths", "Polynomials", None, "For ax² + bx + c, sum of zeroes = −b/a and product = c/a | The graph of a quadratic polynomial is a parabola"),
    _t(10, "Maths", "Pair of Linear Equations in Two Variables", None, "Solve by substitution or elimination | Lines can intersect (one solution), be parallel (none) or coincide (infinitely many)"),
    _t(10, "Maths", "Quadratic Equations", None, "Standard form ax² + bx + c = 0; roots x = (−b ± √(b² − 4ac)) / 2a | The discriminant b² − 4ac decides the nature of the roots"),
    _t(10, "Maths", "Arithmetic Progressions", None, "nth term aₙ = a + (n − 1)d | Sum of n terms Sₙ = n/2 [2a + (n − 1)d]"),
    _t(10, "Maths", "Similar Triangles", None, "Basic proportionality (Thales) theorem: a line parallel to one side divides the other two proportionally | Similarity criteria: AAA, SSS and SAS"),
    _t(10, "Maths", "Trigonometry", None, "sin θ = opposite/hypotenuse, cos θ = adjacent/hypotenuse, tan θ = sin θ / cos θ | Identity: sin²θ + cos²θ = 1"),
    _t(10, "Maths", "Coordinate Geometry", None, "Distance formula: √((x₂ − x₁)² + (y₂ − y₁)²) | Section formula divides a line segment in the ratio m : n"),
    _t(10, "Maths", "Circles", None, "A tangent is perpendicular to the radius at the point of contact | Tangents drawn from an external point are equal in length"),
    _t(10, "Maths", "Areas and Volumes of Combined Solids", None, "Area of a sector = (θ/360°) × πr² | Total volume of a combined solid = sum of the volumes of its parts"),
    _t(10, "Maths", "Statistics and Probability", None, "Mean, median and mode summarise grouped data | Probability of an event = favourable outcomes ÷ total outcomes, between 0 and 1"),
    # ----------------------------- Class 11 ----------------------------
    _t(11, "Physics", "Units and Measurement", None, "SI has seven base units (m, kg, s, A, K, mol, cd) | Dimensional analysis checks if an equation is dimensionally correct"),
    _t(11, "Physics", "Motion in a Straight Line", "projectile", "Velocity is the slope of a position–time graph; acceleration is the slope of a velocity–time graph | For uniform acceleration: v = u + at, s = ut + ½at², v² = u² + 2as"),
    _t(11, "Physics", "Motion in a Plane (Projectile)", "projectile", "Projectile: horizontal velocity is constant, vertical motion has acceleration g | Range R = u² sin 2θ / g is maximum at θ = 45°"),
    _t(11, "Physics", "Laws of Motion", "projectile", "Momentum p = mv; force equals rate of change of momentum | Static friction can be up to μₛN; kinetic friction is μₖN"),
    _t(11, "Physics", "Work, Energy and Power", "spring", "Work–energy theorem: net work = change in kinetic energy | Spring potential energy = ½kx²; power = work ÷ time"),
    _t(11, "Physics", "Gravitation", "solar_system", "Kepler's third law: T² ∝ r³ for planets | Escape velocity from Earth is about 11.2 km/s"),
    _t(11, "Physics", "Thermodynamics and Kinetic Theory", "gas", "Ideal gas equation PV = nRT; pressure comes from molecular collisions with the walls | Average kinetic energy of a molecule is proportional to absolute temperature"),
    _t(11, "Physics", "Oscillations (SHM)", "spring", "SHM: acceleration ∝ −displacement | Spring T = 2π√(m/k); pendulum T = 2π√(L/g)"),
    _t(11, "Physics", "Waves", "wave", "Transverse waves (string) and longitudinal waves (sound); v = fλ | Standing waves form nodes and antinodes; beats occur when two close frequencies combine"),
    _t(11, "Chemistry", "Some Basic Concepts of Chemistry", None, "Mole concept: 1 mol = 6.022 × 10²³ particles; molar mass in g/mol | Empirical formula is the simplest ratio; molecular formula is a whole-number multiple"),
    _t(11, "Chemistry", "Structure of Atom", "atom", "Bohr model: electrons move in fixed energy levels; quantum numbers n, l, mₗ, mₛ describe orbitals | Aufbau principle, Pauli exclusion and Hund's rule decide electron configuration"),
    _t(11, "Chemistry", "Classification of Elements and Periodicity", "reaction", "Modern periodic law: properties are a periodic function of atomic number | Atomic radius decreases across a period; ionisation enthalpy generally increases across a period"),
    _t(11, "Chemistry", "Chemical Bonding and Molecular Structure", "molecule", "VSEPR theory: electron pairs repel and take positions to minimise repulsion | Hybridisation sp (linear), sp² (trigonal planar), sp³ (tetrahedral); lone pairs reduce bond angles"),
    _t(11, "Chemistry", "States of Matter: Gases", "gas", "Boyle's law PV = constant (fixed T), Charles's law V ∝ T (fixed P) | Real gases deviate from ideal behaviour at high pressure and low temperature"),
    _t(11, "Chemistry", "Equilibrium", None, "At equilibrium forward and backward rates are equal; Kc is the ratio of product to reactant concentrations | Le Chatelier's principle: a system shifts to oppose a change"),
    _t(11, "Chemistry", "Hydrocarbons", "molecule", "Alkanes (single bonds), alkenes (double) and alkynes (triple) | Benzene is aromatic with delocalised π electrons"),
    _t(11, "Biology", "Cell: The Unit of Life", "cell", "Prokaryotic cells have no nuclear membrane; eukaryotic cells have membrane-bound organelles | The fluid mosaic model describes the cell membrane"),
    _t(11, "Biology", "Biomolecules", "dna", "Carbohydrates, proteins, lipids and nucleic acids are the main biomolecules | Enzymes are proteins that speed up reactions by lowering activation energy"),
    _t(11, "Biology", "Body Fluids and Circulation", "heart", "The human heart has four chambers; double circulation keeps oxygenated and deoxygenated blood apart | Cardiac output = heart rate × stroke volume (about 5 L/min at rest)"),
    _t(11, "Biology", "Cell Cycle and Cell Division", "cell_division", "Mitosis gives two identical cells; meiosis gives four cells with half the chromosomes | Interphase (G1, S, G2) prepares the cell; DNA is copied in the S phase"),
    _t(11, "Biology", "Photosynthesis in Higher Plants", "cell", "Light reactions in the thylakoid make ATP and NADPH; the Calvin cycle in the stroma fixes CO₂ | C₄ plants (like maize) fix CO₂ efficiently in hot conditions"),
    _t(11, "Biology", "Respiration in Plants", "cell", "Glycolysis happens in the cytoplasm; the Krebs cycle in the mitochondrial matrix | Aerobic respiration yields much more ATP than fermentation"),
    _t(11, "Maths", "Sets, Relations and Functions", None, "A set is a well-defined collection; union, intersection and complement combine sets | A function maps each input to exactly one output"),
    _t(11, "Maths", "Trigonometric Functions", None, "Radian measure: π radians = 180° | sin(A + B) = sin A cos B + cos A sin B"),
    _t(11, "Maths", "Complex Numbers and Quadratic Equations", None, "i² = −1; a complex number is a + ib | Modulus |z| = √(a² + b²)"),
    _t(11, "Maths", "Linear Inequalities", None, "Multiplying or dividing an inequality by a negative number reverses its sign | Solutions are shown on a number line or as a region on a graph"),
    _t(11, "Maths", "Permutations and Combinations", None, "nPr = n! / (n − r)! counts arrangements | nCr = n! / (r!(n − r)!) counts selections"),
    _t(11, "Maths", "Binomial Theorem", None, "(a + b)ⁿ = Σ ⁿCᵣ aⁿ⁻ʳ bʳ | The general term is T(r+1) = ⁿCᵣ aⁿ⁻ʳ bʳ"),
    _t(11, "Maths", "Sequences and Series", None, "GP nth term arⁿ⁻¹; sum Sₙ = a(rⁿ − 1)/(r − 1) | AM ≥ GM for positive numbers"),
    _t(11, "Maths", "Straight Lines and Conic Sections", None, "Slope m = (y₂ − y₁)/(x₂ − x₁); line y = mx + c | Circle x² + y² = r², parabola y² = 4ax, ellipse x²/a² + y²/b² = 1"),
    _t(11, "Maths", "Limits and Derivatives", None, "The derivative is the limit of (f(x + h) − f(x)) / h as h → 0 | d/dx (xⁿ) = n xⁿ⁻¹"),
    _t(11, "Maths", "Statistics and Probability", None, "Variance is the mean of squared deviations; standard deviation is its square root | P(A ∪ B) = P(A) + P(B) − P(A ∩ B)"),
    _t(11, "Computer Science", "Sorting Algorithms", "sorting", "Bubble, selection and insertion sort take O(n²) comparisons in the worst case | Insertion sort is fast on nearly-sorted data"),
    # ----------------------------- Class 12 ----------------------------
    _t(12, "Physics", "Electric Charges and Fields", None, "Coulomb's law F = kq₁q₂ / r²; charge is quantised and conserved | Gauss's law: electric flux through a closed surface = q/ε₀"),
    _t(12, "Physics", "Electrostatic Potential and Capacitance", None, "Potential V = kq/r; work done moving a charge = qΔV | Parallel-plate capacitor C = ε₀A/d; energy stored = ½CV²"),
    _t(12, "Physics", "Current Electricity", "circuit", "Ohm's law V = IR; resistivity depends on the material and temperature | Kirchhoff's laws: junction (current) rule and loop (voltage) rule"),
    _t(12, "Physics", "Moving Charges and Magnetism", None, "Biot–Savart law gives the field of a current element | Force on a moving charge F = qvB sin θ"),
    _t(12, "Physics", "Electromagnetic Induction", "ac_generator", "Faraday's law: induced emf = −dΦ/dt | Lenz's law: the induced current opposes the change that causes it"),
    _t(12, "Physics", "Alternating Current", "transformer", "AC voltage V = V₀ sin ωt; rms value = peak/√2 | Transformer: Vs/Vp = Ns/Np; step-up raises voltage, step-down lowers it; power lines use high voltage to cut losses"),
    _t(12, "Physics", "Electromagnetic Waves", "wave", "EM waves are transverse and travel at c = 3 × 10⁸ m/s in vacuum | Spectrum: radio, microwave, infrared, visible, ultraviolet, X-ray, gamma"),
    _t(12, "Physics", "Ray Optics and Optical Instruments", "lens", "Lens formula 1/v − 1/u = 1/f; lens maker's formula links f to the radii and refractive index | Total internal reflection is used in optical fibres"),
    _t(12, "Physics", "Wave Optics", "wave", "Young's double slit: fringe width β = λD/d | Huygens' principle explains reflection and refraction of wavefronts"),
    _t(12, "Physics", "Atoms and Nuclei", "atom", "Bohr's model explains the hydrogen spectrum; energy Eₙ = −13.6/n² eV | Mass defect gives binding energy E = Δm c²"),
    _t(12, "Chemistry", "Solutions", None, "Raoult's law: partial vapour pressure is proportional to mole fraction | Colligative properties depend on the number of solute particles"),
    _t(12, "Chemistry", "Electrochemistry", "electrolysis", "In a galvanic cell oxidation happens at the anode and reduction at the cathode | Nernst equation links electrode potential to concentration"),
    _t(12, "Chemistry", "Chemical Kinetics", "gas", "Rate depends on concentration; the order of reaction comes from experiment | Arrhenius equation: rate constant rises with temperature"),
    _t(12, "Chemistry", "Coordination Compounds", "molecule", "A central metal ion is bonded to ligands; coordination number = number of donor atoms | Octahedral complexes have six ligands (like SF₆ geometry)"),
    _t(12, "Chemistry", "Biomolecules", "dna", "DNA has deoxyribose sugar and bases A, T, G, C; RNA has ribose and U in place of T | Proteins are polymers of amino acids joined by peptide bonds"),
    _t(12, "Biology", "Principles of Inheritance and Variation", "dna", "Mendel's laws: dominance, segregation and independent assortment | Chromosomal theory of inheritance; linkage reduces independent assortment"),
    _t(12, "Biology", "Molecular Basis of Inheritance", "dna", "DNA is a double helix with A–T (2 H-bonds) and G–C (3 H-bonds) base pairs; replication is semi-conservative | Central dogma: DNA → RNA → protein (transcription, translation)"),
    _t(12, "Biology", "Evolution", None, "Darwin's natural selection: variation plus survival of the fittest | Homologous organs show common ancestry; analogous organs show convergent evolution"),
    _t(12, "Biology", "Biotechnology: Principles and Processes", "dna", "Restriction enzymes cut DNA at specific sites; ligase joins pieces to make recombinant DNA | PCR amplifies DNA; plasmids act as vectors"),
    _t(12, "Biology", "Human Health and Disease", "cell", "Pathogens (bacteria, viruses, protozoa) cause infectious diseases | Vaccines train the immune system using antigens"),
    _t(12, "Maths", "Relations, Functions and Inverse Trigonometry", None, "A function is one-one if different inputs give different outputs and onto if every output is reached | Principal value of sin⁻¹x lies in [−π/2, π/2]"),
    _t(12, "Maths", "Matrices and Determinants", None, "A matrix is invertible only if its determinant is non-zero | AA⁻¹ = I; systems of equations can be solved as X = A⁻¹B"),
    _t(12, "Maths", "Continuity and Differentiability", None, "A function is continuous at a point if its limit equals its value there | Chain rule: d/dx f(g(x)) = f′(g(x)) · g′(x)"),
    _t(12, "Maths", "Applications of Derivatives", None, "f is increasing where f′(x) > 0 | Maxima/minima: f′(x) = 0 and second derivative test (f″ < 0 means maximum)"),
    _t(12, "Maths", "Integrals", None, "Integration is the reverse of differentiation: ∫xⁿ dx = xⁿ⁺¹/(n + 1) + C | A definite integral gives the area under a curve"),
    _t(12, "Maths", "Differential Equations", None, "Order = highest derivative present; degree = its power | Variable separable: rearrange to f(y) dy = g(x) dx and integrate"),
    _t(12, "Maths", "Vectors and 3D Geometry", None, "Dot product a·b = |a||b| cos θ; cross product gives a perpendicular vector | Direction cosines satisfy l² + m² + n² = 1"),
    _t(12, "Maths", "Linear Programming", None, "Optimise a linear objective function subject to linear constraints | The optimum lies at a corner point of the feasible region"),
    _t(12, "Maths", "Probability", None, "Conditional probability P(A|B) = P(A ∩ B) / P(B) | Bayes' theorem updates probabilities using new evidence"),
    _t(12, "Computer Science", "Searching and Trees", "bst", "Binary search on sorted data takes O(log n) steps | In a binary search tree, left keys < node < right keys"),
    _t(12, "Computer Science", "Stack and Queue", "stack", "A stack is LIFO: push and pop happen only at the top (undo button, browser back) | A queue is FIFO: enqueue at the rear, dequeue from the front (ticket line, printer jobs)"),
    # ------------------- Social Science, Class 6–12 -------------------
    _t(6, "Social Science", "Locating Places on the Earth (Maps)", None, "Latitudes run east–west and measure distance north/south of the Equator; longitudes run north–south from the Prime Meridian | Maps use a scale, directions and symbols; the globe is a true model of the Earth", "2010"),
    _t(6, "Social Science", "Oceans and Continents", None, "There are seven continents and five oceans; the Pacific is the largest ocean | About 71% of Earth's surface is covered by water", "2010"),
    _t(6, "Social Science", "Landforms and Life", None, "Mountains, plateaus and plains are the major landforms | People's food, homes and work adapt to the landform they live on"),
    _t(6, "Social Science", "India's Cultural Roots and the Harappan Civilisation", None, "Harappan cities like Harappa, Mohenjo-daro and Dholavira had planned streets, drains and granaries | People traded, used seals and weights, and lived along the Indus and Sarasvati river systems", "bc3000"),
    _t(6, "Social Science", "Grassroots Democracy: Panchayats", None, "The Gram Sabha is the assembly of all adult voters of a village; the Gram Panchayat is elected by it | Local government brings decisions close to the people"),
    _t(7, "Social Science", "Geographical Diversity of India", None, "India has the Himalayas, northern plains, peninsular plateau, deserts, coasts and islands | Diversity of landforms shapes climate, crops and cultures"),
    _t(7, "Social Science", "Understanding the Weather and Atmosphere", None, "The atmosphere has layers: troposphere (weather happens here), stratosphere (ozone layer), mesosphere, thermosphere | Weather is day-to-day; climate is the average over many years"),
    _t(7, "Social Science", "Mahajanapadas and the Rise of Empires (Mauryas)", None, "Sixteen Mahajanapadas existed around the 6th century BCE; Magadha became the most powerful | Chandragupta Maurya founded the Mauryan empire (c. 321 BCE); Ashoka spread dhamma after the Kalinga war", "bc323"),
    _t(7, "Social Science", "The Constitution of India: An Introduction", None, "The Constitution came into force on 26 January 1950; Dr B. R. Ambedkar chaired its drafting committee | It gives Fundamental Rights and makes India a sovereign, socialist, secular, democratic republic"),
    _t(7, "Social Science", "From Barter to Money and Markets", None, "Barter fails when wants do not match (double coincidence of wants); money solves this | Markets connect producers and consumers through a chain of traders"),
    _t(8, "Social Science", "Natural Resources and their Use", None, "Resources are renewable (solar, wind, forests) or non-renewable (coal, petroleum) | Sustainable development means using resources while keeping them for future generations"),
    _t(8, "Social Science", "Delhi Sultanate and the Mughal Empire", None, "The Delhi Sultanate (from 1206) was followed by the Mughals after Babur's victory at Panipat in 1526 | Akbar's policies included the mansabdari system and religious tolerance (sulh-i-kul)", "1600"),
    _t(8, "Social Science", "Colonialism and the East India Company", None, "The English East India Company won the Battle of Plassey (1757) and Buxar (1764) and began ruling Bengal | Company rule changed land revenue, trade and crafts; the 1857 revolt led to direct Crown rule in 1858", "1800"),
    _t(8, "Social Science", "The Indian National Movement", None, "The Indian National Congress was founded in 1885; Gandhi led Non-Cooperation (1920), Civil Disobedience (1930) and Quit India (1942) | India became independent on 15 August 1947", "1945"),
    _t(8, "Social Science", "Parliament and the Making of Laws", None, "Parliament has the Lok Sabha, the Rajya Sabha and the President | A bill becomes law after being passed by both Houses and getting the President's assent"),
    _t(9, "Social Science", "The French Revolution", None, "Began in 1789 with the storming of the Bastille; it spread ideas of liberty, equality and fraternity | The Declaration of the Rights of Man and Citizen ended privileges of the clergy and nobility", "1783"),
    _t(9, "Social Science", "Nazism and the Rise of Hitler", None, "After Germany's defeat in World War I and the Great Depression, Hitler came to power in 1933 | Nazi racial policies led to the Holocaust; World War II began in 1939", "1938"),
    _t(9, "Social Science", "India: Size, Location and Physical Features", None, "India lies entirely in the Northern Hemisphere; the Tropic of Cancer passes through the middle; standard meridian 82°30′E | Physiographic divisions: Himalayas, Northern Plains, Peninsular Plateau, Indian Desert, Coastal Plains, Islands"),
    _t(9, "Social Science", "Climate of India (Monsoon)", None, "India has a monsoon climate; the south-west monsoon brings most rain from June to September | Mawsynram in Meghalaya receives some of the highest rainfall in the world"),
    _t(9, "Social Science", "What is Democracy? Electoral Politics", None, "In a democracy rulers are elected in free and fair elections with one person, one vote | The Election Commission of India conducts elections independently"),
    _t(9, "Social Science", "Poverty as a Challenge", None, "The poverty line is based on the minimum income needed for basic needs | Causes include unemployment, low literacy and inequality; schemes like MGNREGA aim to reduce poverty"),
    _t(10, "Social Science", "Rise of Nationalism in Europe", None, "The French Revolution and Napoleon spread nationalism; Germany (1871, Bismarck) and Italy (1861, Cavour, Garibaldi) were unified | Romanticism used folk culture and language to build national feeling", "1871"),
    _t(10, "Social Science", "Nationalism in India", None, "The Non-Cooperation Movement (1920) followed the Jallianwala Bagh massacre (1919) | The Salt March (1930) started the Civil Disobedience Movement", "1920"),
    _t(10, "Social Science", "The Making of a Global World", None, "Trade, migration and capital flows connected the world; the Silk Routes were early links | The Great Depression (1929) and Bretton Woods institutions (IMF, World Bank) shaped the modern economy", "1914"),
    _t(10, "Social Science", "Resources, Agriculture and Minerals", None, "India has alluvial, black, red, laterite and arid soils; black soil suits cotton | Kharif crops are sown with the monsoon (rice), rabi crops in winter (wheat)"),
    _t(10, "Social Science", "Power Sharing and Federalism", None, "Power is shared between Union and States through Union, State and Concurrent lists | Belgium and Sri Lanka show how sharing power reduces conflict"),
    _t(10, "Social Science", "Development, Sectors and Globalisation", None, "Sectors of the economy: primary (agriculture), secondary (industry) and tertiary (services) | Globalisation increased since the 1991 liberalisation; MNCs connect production across countries"),
    _t(10, "Social Science", "Money and Credit", None, "Money is a medium of exchange; banks take deposits and give loans | Formal credit (banks) is safer and cheaper than informal credit (moneylenders); self-help groups help the rural poor"),
    _t(11, "History", "Writing and City Life (Mesopotamia)", None, "Mesopotamia between the Tigris and Euphrates had early cities like Uruk and Ur | Cuneiform writing began around 3200 BCE for keeping records", "bc3000"),
    _t(11, "History", "An Empire Across Three Continents (Rome)", None, "The Roman Empire spread over Europe, North Africa and West Asia under Augustus | Latin and Greek, trade and slavery shaped Roman society", "bc1"),
    _t(11, "History", "Nomadic Empires (The Mongols)", None, "Genghis Khan united the Mongols in 1206; the empire became the largest land empire | Trade on the Silk Route grew under Mongol rule", "1279"),
    _t(11, "Geography", "Interior of the Earth and Plate Tectonics", None, "Earth has crust, mantle and core | Plate tectonics explains earthquakes, volcanoes and fold mountains like the Himalayas"),
    _t(11, "Geography", "Composition and Structure of the Atmosphere", None, "Nitrogen (~78%) and oxygen (~21%) make up most of the air | Insolation and the heat budget drive winds and climate"),
    _t(11, "Political Science", "Indian Constitution at Work", None, "Fundamental Rights are enforceable by courts; Directive Principles guide policy | India follows a parliamentary system with an independent judiciary"),
    _t(11, "Economics", "Indian Economic Development and Reforms of 1991", None, "Planning began in 1951 with Five Year Plans | The 1991 reforms (liberalisation, privatisation, globalisation) opened up the economy"),
    _t(12, "History", "Bricks, Beads and Bones (Harappan Civilisation)", None, "Mature Harappan phase c. 2600–1900 BCE with planned cities and the Great Bath at Mohenjo-daro | The Harappan script is still undeciphered", "bc3000"),
    _t(12, "History", "Kings and Chronicles: The Mughal Courts", None, "Mughal chronicles like the Akbar Nama by Abul Fazl recorded history | The Mughal empire was at its largest under Aurangzeb", "1700"),
    _t(12, "History", "Colonialism and the Countryside", None, "The Permanent Settlement (1793) fixed revenue in Bengal through zamindars | The Deccan riots of 1875 reflected peasant anger over debt", "1800"),
    _t(12, "History", "Framing the Constitution", None, "The Constituent Assembly met from December 1946 to November 1949 | It debated rights, federalism and language before adopting the Constitution on 26 November 1949", "1945"),
    _t(12, "Geography", "Population, Migration and Human Development", None, "Population distribution depends on climate, soil, water and jobs | Human Development Index measures health, education and income"),
    _t(12, "Political Science", "The Cold War Era and After", None, "The USA and the USSR led rival blocs after 1945; India led the Non-Aligned Movement | The Cold War ended with the disintegration of the USSR in 1991", "1960"),
    _t(12, "Economics", "Macroeconomics: National Income, Money and Banking", None, "GDP measures the value of final goods and services produced in a country | The RBI controls money supply using tools like the repo rate and CRR"),
    _t(12, "Economics", "Microeconomics: Demand and Supply", None, "Law of demand: price up, quantity demanded down (other things equal) | Market equilibrium is where demand equals supply"),
]

# ---------------------------------------------------------------------------------------------
# VISUAL MEMORY labs (10 Dec): topics that had no 3D lab get one of the new labs, opened in the
# view that fits the chapter (e.g. Trigonometry → unit circle). Key = topic title; value =
# (lab id, starting slider values). Same title in two classes = same lab (e.g. Lines and Angles 6 & 9).
# History/civics topics have no lab — they use the Time Map + the picture story instead.
# ---------------------------------------------------------------------------------------------
LAB_MAP: dict[str, tuple[str, dict[str, float]]] = {
    "Exploring Magnets": ("magnet", {"facing": 0}),
    "Moving Charges and Magnetism": ("magnet", {"distance": 9}),
    "Electric Charges and Fields": ("magnet", {"facing": 1, "lines": 16}),
    "Fractions": ("fraction", {"numerator": 3, "denominator": 8}),
    "Ratio and Percentage": ("fraction", {"numerator": 3, "denominator": 4, "shape": 1}),
    "Rational Numbers": ("fraction", {"numerator": 5, "denominator": 4}),
    "Number Systems": ("fraction", {"numerator": 2, "denominator": 3, "shape": 1}),
    "Real Numbers": ("fraction", {"numerator": 7, "denominator": 9, "shape": 1}),
    "Perimeter and Area": ("solids", {"shape": 1, "size": 4, "height": 1}),
    "Mensuration": ("solids", {"shape": 2}),
    "Surface Areas and Volumes": ("solids", {"shape": 3}),
    "Areas and Volumes of Combined Solids": ("solids", {"shape": 5}),
    "Units and Measurement": ("solids", {"shape": 0, "size": 2}),
    "Lines and Angles": ("angles", {"mode": 0, "angle": 50}),
    "Triangles and their Properties": ("angles", {"mode": 1, "angle": 60, "angle2": 70}),
    "Triangles and Congruence": ("angles", {"mode": 1, "angle": 50, "angle2": 50}),
    "Similar Triangles": ("angles", {"mode": 1, "angle": 40, "angle2": 80}),
    "Heron's Formula": ("angles", {"mode": 1, "angle": 55, "angle2": 65}),
    "Quadrilaterals and Circles": ("angles", {"mode": 2, "angle": 60}),
    "Circles": ("angles", {"mode": 2, "angle": 45}),
    "Trigonometry": ("angles", {"mode": 2, "angle": 30}),
    "Trigonometric Functions": ("angles", {"mode": 2, "angle": 135}),
    "Relations, Functions and Inverse Trigonometry": ("angles", {"mode": 2, "angle": 60}),
    "Simple Equations": ("grapher", {"mode": 0, "a": 2, "c": -4}),
    "Linear Equations in One Variable": ("grapher", {"mode": 0, "a": 1.5, "c": -3}),
    "Linear Equations in Two Variables": ("grapher", {"mode": 0, "a": -0.5, "c": 2}),
    "Pair of Linear Equations in Two Variables": ("grapher", {"mode": 2, "a": 1, "b": 4, "c": -2}),
    "Coordinate Geometry": ("grapher", {"mode": 0, "a": 0.5, "c": 1}),
    "Polynomials": ("grapher", {"mode": 1, "a": 1, "b": -1, "c": -6}),
    "Quadratic Equations": ("grapher", {"mode": 1, "a": 1, "b": -5, "c": 6}),
    "Complex Numbers and Quadratic Equations": ("grapher", {"mode": 1, "a": 1, "b": 2, "c": 5}),
    "Straight Lines and Conic Sections": ("grapher", {"mode": 0, "a": -1, "c": 3}),
    "Linear Inequalities": ("grapher", {"mode": 2, "a": 0.5, "b": 3, "c": -1}),
    "Linear Programming": ("grapher", {"mode": 2, "a": -2, "b": 5, "c": 6}),
    "Limits and Derivatives": ("grapher", {"mode": 1, "a": 0.5, "b": 0, "c": -2, "tangent": 2}),
    "Continuity and Differentiability": ("grapher", {"mode": 1, "a": -0.5, "b": 1, "c": 3, "tangent": 1}),
    "Applications of Derivatives": ("grapher", {"mode": 1, "a": -1, "b": 2, "c": 3, "tangent": 1}),
    "Acids, Bases and Neutral Substances": ("ph", {"ph": 3, "indicator": 0}),
    "Acids, Bases and Salts": ("ph", {"ph": 10, "indicator": 1}),
    "Physical and Chemical Changes": ("ph", {"ph": 9, "indicator": 3}),
    "Equilibrium": ("ph", {"ph": 7, "indicator": 1}),
    "Locating Places on the Earth (Maps)": ("globe", {"mode": 0, "lat": 23.5, "lon": 85.3}),
    "Oceans and Continents": ("globe", {"mode": 0, "lat": 0, "lon": 0}),
    "India: Size, Location and Physical Features": ("globe", {"mode": 0, "lat": 23.5, "lon": 82.5}),
    "Climate of India (Monsoon)": ("globe", {"mode": 0, "lat": 23.5, "lon": 78}),
    "Understanding the Weather and Atmosphere": ("globe", {"mode": 2}),
    "Composition and Structure of the Atmosphere": ("globe", {"mode": 2}),
    "Interior of the Earth and Plate Tectonics": ("globe", {"mode": 1}),
    "Landforms and Life": ("globe", {"mode": 1}),
    "Force and Pressure": ("incline", {"angle": 20, "mu": 0.3}),
    "Friction": ("incline", {"angle": 30, "mu": 0.5}),
    "Statistics": ("probability", {"kind": 1, "rolls": 200}),
    "Statistics and Probability": ("probability", {"kind": 2, "rolls": 500}),
    "Probability": ("probability", {"kind": 2, "rolls": 1000}),
    "Patterns in Mathematics": ("sequence", {"kind": 2, "n": 7}),
    "Squares, Square Roots and Exponents": ("sequence", {"kind": 2, "n": 9}),
    "Arithmetic Progressions": ("sequence", {"kind": 0, "a": 3, "d": 4}),
    "Sequences and Series": ("sequence", {"kind": 1, "a": 1, "d": 2, "n": 8}),
    "Integers": ("sequence", {"kind": 0, "a": -8, "d": 2, "n": 9}),
    # Class 11–12 maths that had no picture before (added 10 Dec evening)
    "Sets, Relations and Functions": ("venn", {}),
    "Permutations and Combinations": ("probability", {"kind": 3, "rolls": 640}),
    "Binomial Theorem": ("probability", {"kind": 3, "rolls": 1280}),
    "Matrices and Determinants": ("vectors", {"mode": 1}),
    "Vectors and 3D Geometry": ("vectors", {"mode": 0}),
    "Integrals": ("grapher", {"mode": 3, "a": -0.5, "b": 2, "c": 1, "tangent": 3}),
    "Differential Equations": ("grapher", {"mode": 4, "a": 0.3, "c": 1}),
}
for _t_ in TOPICS:
    if not _t_["lab"] and _t_["title"] in LAB_MAP:
        _t_["lab"], _t_["lab_params"] = LAB_MAP[_t_["title"]]
    _t_.setdefault("lab_params", {})

TOPIC_BY_ID = {t["id"]: t for t in TOPICS}


def links_for(t: dict[str, Any]) -> dict[str, str]:
    """Official free textbook sources for this topic (we link, we never copy content)."""
    return {
        "ncert_textbook": NCERT_TEXTBOOKS,
        "diksha": DIKSHA,
    }


def list_topics() -> list[dict[str, Any]]:
    return [{**t, "links": links_for(t)} for t in TOPICS]


def offline_quiz(t: dict[str, Any], n: int = 6) -> list[dict[str, Any]]:
    """
    Quiz WITHOUT AI, built from the syllabus key points — so the Quiz tab is never empty.
    Two question types, both with only ONE right answer (no ambiguity):
      A) "Which of these is from the chapter X?"  → right = a key point of X,
         wrong = key points of OTHER chapters of the same class + subject.
      B) "This fact is from which chapter?"        → right = X, wrong = other chapter titles.
    Seeded by the topic id → the same chapter always gets the same quiz (stable when shared).
    """
    rng = random.Random(t["id"])
    same = [o for o in TOPICS if o["id"] != t["id"] and o["subject"] == t["subject"] and o["cls"] == t["cls"]]
    if len(same) < 3:  # tiny subject list → borrow from neighbouring classes of the same subject
        same += [o for o in TOPICS if o["id"] != t["id"] and o["subject"] == t["subject"] and o not in same]
    if len(same) < 3:  # still too few (e.g. Computer Science) → any chapter of the same class
        same += [o for o in TOPICS if o["id"] != t["id"] and o["cls"] == t["cls"] and o not in same]
    same = [o for o in same if o["title"] != t["title"]]
    if len(same) < 3:
        return []
    qs: list[dict[str, Any]] = []
    for point in t["points"]:
        others = rng.sample(same, 3)
        opts = [point] + [rng.choice(o["points"]) for o in others]
        rng.shuffle(opts)
        qs.append({"question": f"Which of these is from the chapter \"{t['title']}\"?", "options": opts,
                   "answer_index": opts.index(point), "concept": t["title"], "timestamp_sec": 0,
                   "explanation": f"Correct: \"{point}\" — this is a key point of {t['title']}. The others are from "
                                  + ", ".join(o["title"] for o in others) + "."})
        titles = [t["title"]] + [o["title"] for o in rng.sample(same, 3)]
        rng.shuffle(titles)
        qs.append({"question": f"\"{point}\" — this is from which chapter?", "options": titles,
                   "answer_index": titles.index(t["title"]), "concept": t["title"], "timestamp_sec": 0,
                   "explanation": f"It is from {t['title']} (Class {t['cls']} {t['subject']})."})
    return qs[:n]


def _demo_pack(t: dict[str, Any]) -> dict[str, Any]:
    """Offline pack built only from the built-in key points (no AI) — clearly labelled."""
    return {
        "title": f"{t['title']} — Class {t['cls']} {t['subject']}",
        "subject": t["subject"],
        "summary": " ".join(t["points"]),
        "notes": [{"timestamp_sec": 0, "heading": f"Key idea {i + 1}", "points": [p]} for i, p in enumerate(t["points"])],
        "key_concepts": [{"term": f"Key idea {i + 1}", "explanation": p} for i, p in enumerate(t["points"])],
        "quiz": offline_quiz(t),
        "mindmap_root": t["title"],
        "mindmap": [{"label": f"Idea {i + 1}", "children": [p[:60]]} for i, p in enumerate(t["points"])],
        "simulation": {"template_id": t["lab"], "title": "", "explanation": "", "try_this": [],
                       "params": dict(t.get("lab_params") or {})} if t["lab"] else None,
    }


def study_pack(topic_id: str, language: str = "english", refresh: bool = False,
               offline: bool = False) -> dict[str, Any]:
    t = TOPIC_BY_ID.get(topic_id)
    if not t:
        raise LectureError("Unknown topic.", status=404)
    base = {"topic": {k: t[k] for k in ("id", "cls", "subject", "title", "lab", "lab_params")}, "links": links_for(t),
            "video_id": None, "url": None, "language": language, "created_at": time.time()}

    if offline or settings.force_demo or not settings.ai_configured:
        # offline=True: the browser asks for this when the AI request failed/timed out → instant answer.
        lesson = visual.ensure(normalize(_demo_pack(t)), t["points"], t["title"])
        lesson.update(base, id=f"topic-demo-{topic_id}", source="demo",
                      notice=("AI was slow — showing the quick offline notes + quiz. Tap 🔄 AI notes to try again."
                              if offline else "Offline pack from built-in key points (AI not connected)."))
        return lesson

    store = get_store()
    key = f"topic_{topic_id}_{language}"
    if not refresh and (cached := store.get(COLLECTION, key)):
        cached["cached"] = True
        visual.ensure(cached, t["points"], t["title"])  # packs saved before 10 Dec get a picture story too
        return cached

    prompt = f"""You are an expert CBSE/NCERT teacher. Create a study pack for:
Class {t['cls']} {t['subject']} — topic "{t['title']}" (follow the NCERT syllabus for this class; do not go beyond it).
Key points to cover at minimum: {' | '.join(t['points'])}
Produce (keep it compact — short sentences): title, subject, a 3-5 sentence summary, 4-6 note sections
(timestamp_sec = 0), 4-6 key concepts with exact definitions/formulas, exactly 6 exam-style MCQs (4 options, answer_index, explanation, concept, timestamp_sec = 0),
a mind map, VISUAL MEMORY (4-6 visual_memory cues, one per key idea: icon = 1-2 emojis that SHOW the idea,
picture = a vivid, funny, concrete scene a Class {t['cls']} student in a small Indian town can imagine using everyday
objects (max 25 words), remember = the exact fact in max 15 words; plus memory_hook = one short mnemonic,
rhyme or acronym for the whole chapter), and the best 3D simulation from this list (or "none"):
{catalog_for_prompt()}
Be factually correct and age-appropriate for Class {t['cls']}. {LANGUAGE_RULES.get(language, LANGUAGE_RULES['english'])}"""
    try:
        raw = gemini.generate_json([prompt], LectureAI)  # text-only → Nemotron backup works here too
    except gemini.GeminiError:
        lesson = visual.ensure(normalize(_demo_pack(t)), t["points"], t["title"])  # worst case: still useful offline pack
        lesson.update(base, id=f"topic-demo-{topic_id}", source="demo",
                      notice="AI is busy right now — showing the quick offline notes + quiz. Tap 🔄 AI notes in a minute.")
        return lesson
    provider = raw.pop("_provider", "gemini")
    lesson = visual.ensure(normalize(raw), t["points"], t["title"])  # AI picture story, or offline one
    if not lesson["simulation"] and t["lab"]:
        lesson["simulation"] = normalize({"simulation": {"template_id": t["lab"], "params": dict(t.get("lab_params") or {})}})["simulation"]
    lesson.update(base, id=key, source=f"{provider}-topic", cached=False)
    try:
        store.put(COLLECTION, key, lesson)
    except Exception:
        pass
    return lesson


def get_topic_pack(pack_id: str) -> dict[str, Any] | None:
    pack = get_store().get(COLLECTION, pack_id)
    if pack:
        t = TOPIC_BY_ID.get((pack.get("topic") or {}).get("id", ""))
        visual.ensure(pack, t["points"] if t else [], t["title"] if t else "")
    return pack
