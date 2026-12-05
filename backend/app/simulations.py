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
        "title": "Solar System",
        "subjects": ["astronomy", "geography", "gravitation", "planets", "orbits"],
        "description": "Planets orbiting the Sun; inner planets move faster (Kepler's 3rd law).",
        "params": {
            "planets": ["Number of planets", 1, 8, 1, 8, ""],
            "speed": ["Time speed", 0.1, 5, 0.1, 1, "x"],
        },
    },
    "atom": {
        "title": "Bohr Atom Model",
        "subjects": ["chemistry", "atomic structure", "electrons", "shells"],
        "description": "Electrons arranged in shells (2, 8, 8 ...) around the nucleus.",
        "params": {
            "atomic_number": ["Atomic number (Z)", 1, 20, 1, 6, ""],
            "speed": ["Electron speed", 0.1, 3, 0.1, 1, "x"],
        },
    },
    "sorting": {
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
        "title": "Binary Search Tree",
        "subjects": ["computer science", "dsa", "trees", "binary search tree", "data structures", "searching"],
        "description": "Random keys inserted into a BST one by one, then a search path is highlighted.",
        "params": {
            "nodes": ["Number of keys", 3, 20, 1, 10, ""],
            "speed": ["Insert speed", 0.5, 5, 0.5, 1.5, "x"],
            "seed": ["Random seed", 1, 99, 1, 7, ""],
        },
    },
}


def catalog_for_prompt() -> str:
    """Short text version of the catalog that we paste into the Gemini prompt."""
    lines = []
    for sim_id, sim in SIM_CATALOG.items():
        params = ", ".join(f"{name} ({p[1]}–{p[2]} {p[5]})".strip() for name, p in sim["params"].items())
        lines.append(f'- "{sim_id}": {sim["title"]} — {sim["description"]} Params: {params}')
    return "\n".join(lines)


def catalog_for_client() -> dict[str, Any]:
    """JSON-friendly catalog for the frontend (GET /api/simulations)."""
    out: dict[str, Any] = {}
    for sim_id, sim in SIM_CATALOG.items():
        out[sim_id] = {
            "title": sim["title"],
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
