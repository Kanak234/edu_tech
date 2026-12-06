"""
simulations.py — the catalog of 3D simulation TEMPLATES the app can show.

WHY TEMPLATES (not AI-written code): if Gemini wrote Three.js code live, it could
break on stage. So we hand-built 8 reliable simulations in the frontend, and
Gemini only CHOOSES one and fills in its parameter values. This file is the
single source of truth for which templates exist and the safe range of every
slider.

FLOW: lecture.py puts this catalog into the Gemini prompt -> Gemini answers with
`template_id` + params -> `sanitize_simulation()` here clamps the values ->
frontend gets the catalog from GET /api/simulations and draws sliders from it.
"""

from __future__ import annotations

from typing import Any

# Each param: name -> (label, min, max, step, default, unit)
SIM_CATALOG: dict[str, dict[str, Any]] = {
    "projectile": {
        "subject": "Physics",
        "classes": "Class 9, 11",
        "title": "Projectile Motion",
        "subjects": ["physics", "kinematics", "motion", "gravity"],
        "description": "A ball launched at an angle; shows the parabolic path, range and max height.",
        "params": {
            "velocity": ["Launch speed", 5, 50, 1, 20, "m/s"],
            "angle": ["Launch angle", 5, 85, 1, 45, "deg"],
            "gravity": ["Gravity", 1.6, 25, 0.1, 9.8, "m/s²"],
        },
    },
    "pendulum": {
        "subject": "Physics",
        "classes": "Class 9, 11",
        "title": "Simple Pendulum",
        "subjects": ["physics", "oscillation", "shm", "time period"],
        "description": "A swinging bob; time period T = 2π√(L/g).",
        "params": {
            "length": ["String length", 0.5, 4, 0.1, 2, "m"],
            "gravity": ["Gravity", 1.6, 25, 0.1, 9.8, "m/s²"],
            "amplitude": ["Starting angle", 5, 60, 1, 25, "deg"],
        },
    },
    "spring": {
        "subject": "Physics",
        "classes": "Class 11",
        "title": "Spring–Mass Oscillator",
        "subjects": ["physics", "hooke's law", "shm", "damping"],
        "description": "A mass on a spring; shows Hooke's law, SHM and damping.",
        "params": {
            "mass": ["Mass", 0.2, 5, 0.1, 1, "kg"],
            "stiffness": ["Spring constant k", 1, 50, 1, 10, "N/m"],
            "damping": ["Damping", 0, 2, 0.05, 0.1, ""],
        },
    },
    "wave": {
        "subject": "Physics",
        "classes": "Class 9, 11",
        "title": "Transverse Wave",
        "subjects": ["physics", "waves", "sound", "light", "frequency"],
        "description": "A travelling wave; change amplitude, frequency and wavelength (v = fλ).",
        "params": {
            "amplitude": ["Amplitude", 0.2, 2, 0.1, 1, "m"],
            "frequency": ["Frequency", 0.2, 3, 0.1, 1, "Hz"],
            "wavelength": ["Wavelength", 1, 8, 0.5, 4, "m"],
        },
    },
    "solar_system": {
        "subject": "Astronomy",
        "classes": "Class 6, 8",
        "title": "Solar System",
        "subjects": ["astronomy", "geography", "gravitation", "planets", "orbits"],
        "description": "Planets orbiting the Sun; inner planets move faster (Kepler's 3rd law).",
        "params": {
            "planets": ["Number of planets", 1, 8, 1, 8, ""],
            "speed": ["Time speed", 0.1, 5, 0.1, 1, "x"],
        },
    },
    "atom": {
        "subject": "Chemistry",
        "classes": "Class 9",
        "title": "Bohr Atom Model",
        "subjects": ["chemistry", "atomic structure", "electrons", "shells"],
        "description": "Electrons arranged in shells (2, 8, 8 ...) around the nucleus.",
        "params": {
            "atomic_number": ["Atomic number (Z)", 1, 20, 1, 6, ""],
            "speed": ["Electron speed", 0.1, 3, 0.1, 1, "x"],
        },
    },
    "sorting": {
        "subject": "Computer Science",
        "classes": "Class 11, 12, college",
        "title": "Sorting Algorithm Visualizer",
        "subjects": ["computer science", "dsa", "algorithms", "sorting", "bubble sort", "selection sort", "insertion sort"],
        "description": "3D bars being sorted step by step; algorithm: 0 = bubble, 1 = selection, 2 = insertion.",
        "params": {
            "size": ["Array size", 5, 30, 1, 12, ""],
            "speed": ["Steps per second", 1, 30, 1, 6, ""],
            "algorithm": ["Algorithm (0 bubble, 1 selection, 2 insertion)", 0, 2, 1, 0, ""],
        },
    },
    "bst": {
        "subject": "Computer Science",
        "classes": "Class 12, college",
        "title": "Binary Search Tree",
        "subjects": ["computer science", "dsa", "trees", "binary search tree", "data structures", "searching"],
        "description": "Random keys inserted into a BST one by one, then a search path is highlighted.",
        "params": {
            "nodes": ["Number of keys", 3, 20, 1, 10, ""],
            "speed": ["Insert speed", 0.5, 5, 0.5, 1.5, "x"],
            "seed": ["Random seed", 1, 99, 1, 7, ""],
        },
    },
    "lens": {
        "subject": "Physics",
        "classes": "Class 10, 12",
        "title": "Convex Lens — Image Formation",
        "subjects": ["physics", "optics", "light", "lens", "refraction", "image formation"],
        "description": "Object in front of a convex lens; principal rays show where the image forms (1/v − 1/u = 1/f).",
        "params": {
            "focal_length": ["Focal length f", 5, 30, 1, 15, "cm"],
            "object_distance": ["Object distance u", 5, 60, 1, 30, "cm"],
            "object_height": ["Object height", 1, 5, 0.5, 3, "cm"],
        },
    },
    "circuit": {
        "subject": "Physics",
        "classes": "Class 10, 12",
        "title": "Ohm's Law Circuit",
        "subjects": ["physics", "electricity", "current", "ohm's law", "resistance", "voltage", "power"],
        "description": "Battery, resistor and bulb in series; electrons drift faster and the bulb glows brighter as I = V/R rises.",
        "params": {
            "voltage": ["Battery voltage V", 1, 12, 0.5, 6, "V"],
            "resistance": ["Resistance R", 1, 20, 0.5, 4, "Ω"],
        },
    },
    "gas": {
        "subject": "Chemistry",
        "classes": "Class 9, 11",
        "title": "Gas in a Box — Kinetic Theory",
        "subjects": ["chemistry", "physics", "gas laws", "boyle's law", "charles's law", "kinetic theory", "states of matter", "pressure"],
        "description": "Molecules bouncing in a box with a piston; pressure rises with temperature and falls with volume (PV = nRT).",
        "params": {
            "temperature": ["Temperature T", 100, 800, 10, 300, "K"],
            "volume": ["Volume (piston)", 0.3, 1, 0.05, 1, "×"],
            "particles": ["Number of molecules", 20, 150, 1, 60, ""],
        },
    },
    "molecule": {
        "subject": "Chemistry",
        "classes": "Class 11",
        "title": "Molecule Shapes (VSEPR)",
        "subjects": ["chemistry", "chemical bonding", "vsepr", "molecular geometry", "bond angle", "hybridisation"],
        "description": "3D shapes of molecules: 0 H₂, 1 H₂O, 2 CO₂, 3 NH₃, 4 CH₄, 5 BF₃, 6 PCl₅, 7 SF₆ with bond angles and lone pairs.",
        "params": {
            "molecule": ["Molecule (0 H₂ · 1 H₂O · 2 CO₂ · 3 NH₃ · 4 CH₄ · 5 BF₃ · 6 PCl₅ · 7 SF₆)", 0, 7, 1, 1, ""],
            "spin": ["Rotation speed", 0, 2, 0.1, 0.5, "×"],
        },
    },
    "cell": {
        "subject": "Biology",
        "classes": "Class 8, 9",
        "title": "Plant & Animal Cell",
        "subjects": ["biology", "cell", "cell structure", "organelles", "plant cell", "animal cell", "fundamental unit of life"],
        "description": "Cut-open 3D cell with labelled organelles; 0 = animal cell, 1 = plant cell (cell wall, chloroplasts, big vacuole).",
        "params": {
            "cell_type": ["Cell type (0 animal, 1 plant)", 0, 1, 1, 0, ""],
            "spin": ["Rotation speed", 0, 2, 0.1, 0.3, "×"],
        },
    },
    "dna": {
        "subject": "Biology",
        "classes": "Class 10, 12",
        "title": "DNA Double Helix",
        "subjects": ["biology", "dna", "genetics", "heredity", "base pairing", "replication", "molecular basis of inheritance"],
        "description": "Double helix with A–T and G–C base pairs; the unzip slider separates the strands like in replication.",
        "params": {
            "base_pairs": ["Base pairs", 8, 40, 1, 20, ""],
            "unzip": ["Unzip (replication)", 0, 1, 0.05, 0, ""],
            "spin": ["Rotation speed", 0, 2, 0.1, 0.5, "×"],
        },
    },
    # ---- Added Dec 2026: EM induction, cell division, heart, electrolysis, periodic-table reactions
    "ac_generator": {
        "subject": "Physics",
        "classes": "Class 10, 12",
        "title": "AC Generator (EM Induction)",
        "subjects": ["physics", "electromagnetic induction", "faraday", "generator", "alternating current", "magnetic effects"],
        "description": "A coil spins between N and S poles; the changing flux induces an AC emf e = NBAω sin ωt, drawn live as a graph.",
        "params": {
            "turns": ["Number of turns N", 10, 200, 10, 50, ""],
            "field": ["Magnetic field B", 0.1, 1, 0.05, 0.5, "T"],
            "speed": ["Rotation speed", 0.2, 3, 0.1, 1, "rev/s"],
        },
    },
    "transformer": {
        "subject": "Physics",
        "classes": "Class 10, 12",
        "title": "Transformer (Mutual Induction)",
        "subjects": ["physics", "transformer", "mutual induction", "alternating current", "step up", "step down"],
        "description": "Primary and secondary coils on an iron core; Vs/Vp = Ns/Np. Changing flux flows round the core and reverses with the AC.",
        "params": {
            "primary_turns": ["Primary turns Np", 50, 1000, 10, 200, ""],
            "secondary_turns": ["Secondary turns Ns", 10, 2000, 10, 400, ""],
            "input_voltage": ["Input voltage Vp", 6, 240, 1, 12, "V"],
            "load": ["Load resistance", 2, 200, 1, 20, "Ω"],
        },
    },
    "electrolysis": {
        "subject": "Chemistry",
        "classes": "Class 10, 12",
        "title": "Electrolysis",
        "subjects": ["chemistry", "electrolysis", "electrochemistry", "faraday", "electroplating", "chemical effects of current"],
        "description": "Ions move to the electrodes; water splits into H₂ and O₂ (2 : 1), or copper plates the cathode. Faraday's law gives the amounts.",
        "params": {
            "electrolyte": ["Electrolyte (0 water, 1 CuSO₄)", 0, 1, 1, 0, ""],
            "voltage": ["Battery voltage", 0, 12, 0.5, 6, "V"],
            "concentration": ["Concentration", 0.1, 2, 0.1, 1, "M"],
        },
    },
    "reaction": {
        "subject": "Chemistry",
        "classes": "Class 8, 9, 10, 11",
        "title": "Periodic Table Reactions",
        "subjects": ["chemistry", "periodic table", "chemical reaction", "ionic bond", "covalent bond", "valency", "metals and non-metals", "balanced equation"],
        "description": "Pick two elements on the periodic table and watch them react: balanced equation, ionic or covalent bond, electrons moving.",
        "params": {
            "element_a": ["Element 1 (atomic no.)", 1, 53, 1, 11, "element"],
            "element_b": ["Element 2 (atomic no.)", 1, 53, 1, 17, "element"],
            "speed": ["Animation speed", 0.3, 2, 0.1, 1, "×"],
        },
    },
    "cell_division": {
        "subject": "Biology",
        "classes": "Class 10, 11",
        "title": "Mitosis & Meiosis",
        "subjects": ["biology", "cell division", "mitosis", "meiosis", "cell cycle", "chromosomes", "reproduction"],
        "description": "Chromosomes condense, line up and separate phase by phase; mitosis makes 2 identical cells, meiosis makes 4 haploid cells.",
        "params": {
            "division": ["Type (0 mitosis, 1 meiosis)", 0, 1, 1, 0, ""],
            "pairs": ["Chromosome pairs (n)", 1, 4, 1, 2, ""],
            "speed": ["Speed", 0.2, 2, 0.1, 0.6, "×"],
        },
    },
    "heart": {
        "subject": "Biology",
        "classes": "Class 10, 11",
        "title": "Human Heart & Circulation",
        "subjects": ["biology", "heart", "circulation", "double circulation", "blood", "life processes", "body fluids", "transportation"],
        "description": "Four chambers beat in order; blood turns red in the lungs and blue in the body — double circulation, with cardiac output.",
        "params": {
            "heart_rate": ["Heart rate", 40, 180, 1, 72, "bpm"],
            "stroke_volume": ["Stroke volume", 40, 120, 5, 70, "mL"],
        },
    },
}


def catalog_for_prompt() -> str:
    """Short text version of the catalog that we paste into the Gemini prompt."""
    lines = []
    for sim_id, sim in SIM_CATALOG.items():
        params = ", ".join(f"{name} ({p[1]}–{p[2]} {p[5]})".strip() for name, p in sim["params"].items())
        lines.append(f'- "{sim_id}" [{sim["subject"]}, {sim["classes"]}]: {sim["title"]} — {sim["description"]} Params: {params}')
    return "\n".join(lines)


def catalog_for_client() -> dict[str, Any]:
    """JSON-friendly catalog for the frontend (GET /api/simulations)."""
    out: dict[str, Any] = {}
    for sim_id, sim in SIM_CATALOG.items():
        out[sim_id] = {
            "title": sim["title"],
            "subject": sim["subject"],
            "classes": sim["classes"],
            "description": sim["description"],
            "params": {
                name: {"label": p[0], "min": p[1], "max": p[2], "step": p[3], "default": p[4], "unit": p[5]}
                for name, p in sim["params"].items()
            },
        }
    return out


def sanitize_simulation(sim: dict[str, Any] | None) -> dict[str, Any] | None:
    """
    Make whatever Gemini returned SAFE for the frontend:
    - unknown template -> None (frontend shows "no simulation for this video")
    - every param clamped into its allowed range; missing ones get the default
    WHY: an AI value like velocity=5000 would make the 3D scene fly off-screen.
    """
    if not sim:
        return None
    template_id = str(sim.get("template_id", "")).strip().lower()
    if template_id not in SIM_CATALOG:
        return None
    spec = SIM_CATALOG[template_id]["params"]

    # Gemini sends params as a list of {name, value} (Gemini schemas can't do free-form dicts).
    raw: dict[str, Any] = {}
    for item in sim.get("params") or []:
        if isinstance(item, dict) and "name" in item:
            raw[str(item["name"])] = item.get("value")
    if isinstance(sim.get("params"), dict):  # also accept a plain dict (demo data / tests)
        raw.update(sim["params"])

    clean: dict[str, float] = {}
    for name, (_label, lo, hi, step, default, _unit) in spec.items():
        try:
            value = float(raw.get(name, default))
        except (TypeError, ValueError):
            value = float(default)
        value = max(lo, min(hi, value))
        if step >= 1:  # integer-only sliders (planets, array size ...)
            value = round(value)
        clean[name] = value

    return {
        "template_id": template_id,
        "title": str(sim.get("title") or SIM_CATALOG[template_id]["title"])[:120],
        "explanation": str(sim.get("explanation") or "")[:1200],
        "try_this": [str(t)[:240] for t in (sim.get("try_this") or [])][:5],
        "params": clean,
    }
