"""
pyq.py — PYQ Pattern Predictor: ~10 saal ke previous year questions -> pattern -> likely questions.

BOARDS: CBSE, JAC (Jharkhand), BSEB (Bihar) — Class 10 and Class 12. (Other boards: future update.)

WHY: board students of Jharkhand/Bihar revise from "important questions" guesswork. Board papers DO
repeat chapters and question types year after year. If we line up ~10 years of papers, the pattern
(which chapter comes every year, which question repeats, what is trending up) shows what is likely.

TWO WAYS TO PREDICT (honest about which one was used — shown in the UI as `basis`):
  1. "papers"  — the student/teacher pastes past papers (with year headings like "2019").
                 analyze_papers() does REAL pattern recognition, no AI needed:
                   question -> chapter (keyword match) -> chapter x year table ->
                   score = how many years it came (coverage) + recent years count more (trend) ->
                   questions that repeat across years (word-overlap / Jaccard >= 0.5) are flagged.
                 Then the AI writes likely questions FROM that table.
  2. "ai-pattern" — nothing pasted: the AI predicts from its general knowledge of the board's
                 last ~10 years pattern. Labelled "AI estimate" — NOT verified year by year.
  If the AI is down, an offline guess is built from the table / chapter list (labelled "offline").

IMPORTANT: this is a PREDICTION / guess paper for revision, never a "leak". The UI says so.
FLOW: main.py GET /api/pyq/options, POST /api/pyq/predict -> predict() -> analyze_papers()
      -> gemini.generate_json() -> normalize -> cached in store collection "pyq".
"""

from __future__ import annotations

import hashlib
import logging
import re
import time
from typing import Any, Literal

from pydantic import BaseModel, Field

from . import gemini
from .config import settings
from .langdetect import same_language_rule
from .lecture import LANGUAGE_RULES, LectureError
from .storage import get_store

log = logging.getLogger("vidya.pyq")

COLLECTION = "pyq"
YEARS = list(range(2016, 2026))  # 10 board-exam years: 2016 … 2025

BOARDS = {
    "cbse": "CBSE",
    "jac": "JAC (Jharkhand Academic Council)",
    "bseb": "Bihar Board (BSEB)",
}

# ---------------------------------------------------------------------------
# Chapter lists (NCERT rationalised syllabus — CBSE, JAC and BSEB all use NCERT books for these
# subjects). Each chapter: (name, extra keywords used to match a pasted question to the chapter).
# The chapter name's own words are keywords too (see _keywords()).
# ---------------------------------------------------------------------------
def _c(name: str, kw: str = "") -> tuple[str, list[str]]:
    return name, [k.strip().lower() for k in kw.split(",") if k.strip()]


CHAPTERS: dict[int, dict[str, list[tuple[str, list[str]]]]] = {
    10: {
        "Science": [
            _c("Chemical Reactions and Equations", "balanced equation, combination reaction, decomposition, displacement, redox, oxidation, rancidity, corrosion, precipitation"),
            _c("Acids, Bases and Salts", "ph, indicator, litmus, baking soda, washing soda, bleaching powder, plaster of paris, neutralisation"),
            _c("Metals and Non-metals", "ionic compound, reactivity series, ore, roasting, calcination, alloy, extraction, ductile, malleable"),
            _c("Carbon and its Compounds", "covalent, homologous, ethanol, ethanoic, esterification, saponification, soap, detergent, isomer, functional group"),
            _c("Life Processes", "nutrition, photosynthesis, respiration, transportation, excretion, nephron, heart, stomata, digestion, xylem, phloem"),
            _c("Control and Coordination", "neuron, reflex arc, brain, hormone, auxin, phototropism, endocrine, thyroid, insulin"),
            _c("How do Organisms Reproduce?", "binary fission, budding, regeneration, pollination, fertilisation, menstruation, contraception, sexual reproduction"),
            _c("Heredity", "mendel, dominant, recessive, monohybrid, dihybrid, sex determination, trait, genotype, phenotype"),
            _c("Light: Reflection and Refraction", "mirror, lens, refractive index, focal length, magnification, concave, convex, snell, power of lens"),
            _c("The Human Eye and the Colourful World", "myopia, hypermetropia, presbyopia, prism, dispersion, scattering, tyndall, rainbow, twinkling"),
            _c("Electricity", "ohm, resistance, resistivity, series, parallel, current, potential difference, heating effect, power, joule"),
            _c("Magnetic Effects of Electric Current", "magnetic field, solenoid, right hand thumb, fleming, electric motor, field lines, domestic circuit, fuse"),
            _c("Our Environment", "ecosystem, food chain, food web, trophic, ozone, biodegradable, ten percent"),
        ],
        "Maths": [
            _c("Real Numbers", "hcf, lcm, prime factorisation, irrational, fundamental theorem of arithmetic"),
            _c("Polynomials", "zeroes, quadratic polynomial, sum of zeroes, product of zeroes"),
            _c("Pair of Linear Equations in Two Variables", "substitution, elimination, consistent, inconsistent, two variables"),
            _c("Quadratic Equations", "discriminant, roots, quadratic formula, nature of roots, factorisation"),
            _c("Arithmetic Progressions", "ap, nth term, common difference, sum of first n terms"),
            _c("Triangles", "similar, thales, basic proportionality, bpt, similarity, aaa, sss, sas"),
            _c("Coordinate Geometry", "distance formula, section formula, midpoint, coordinates, ratio"),
            _c("Introduction to Trigonometry", "sin, cos, tan, trigonometric identity, trigonometric ratios, prove that"),
            _c("Some Applications of Trigonometry", "height and distance, angle of elevation, angle of depression, tower"),
            _c("Circles", "tangent, point of contact, radius perpendicular, two tangents"),
            _c("Areas Related to Circles", "sector, segment, arc, minor, major"),
            _c("Surface Areas and Volumes", "cylinder, cone, sphere, hemisphere, frustum, combination of solids"),
            _c("Statistics", "mean, median, mode, class interval, grouped data, ogive"),
            _c("Probability", "probability, dice, coin, cards, event, outcome"),
        ],
        "Social Science": [
            _c("The Rise of Nationalism in Europe", "french revolution, napoleon, unification, germany, italy, mazzini, bismarck, garibaldi"),
            _c("Nationalism in India", "non-cooperation, civil disobedience, salt march, gandhi, rowlatt, jallianwala, khilafat, satyagraha"),
            _c("The Making of a Global World", "silk route, rinderpest, indentured, great depression, bretton woods, corn laws"),
            _c("The Age of Industrialisation", "proto-industrialisation, factory, gomastha, jobber, handloom"),
            _c("Print Culture and the Modern World", "printing press, gutenberg, print, books, newspaper"),
            _c("Resources and Development", "soil, land use, resource planning, alluvial, black soil, laterite, erosion"),
            _c("Forest and Wildlife Resources", "forest, wildlife, chipko, project tiger, conservation"),
            _c("Water Resources", "dam, multipurpose, rainwater harvesting, narmada"),
            _c("Agriculture", "kharif, rabi, zaid, crop, green revolution, shifting agriculture, rice, wheat"),
            _c("Minerals and Energy Resources", "mineral, coal, iron ore, mica, non-conventional, solar, energy"),
            _c("Manufacturing Industries", "industry, cotton textile, iron and steel, pollution, agro based"),
            _c("Lifelines of National Economy", "transport, roadways, railways, pipelines, communication, trade"),
            _c("Power Sharing", "belgium, sri lanka, majoritarianism, horizontal, vertical"),
            _c("Federalism", "federal, union list, state list, concurrent list, decentralisation, panchayati raj"),
            _c("Gender, Religion and Caste", "gender division, feminist, communalism, secular, caste"),
            _c("Political Parties", "political party, national party, regional party, multi-party, anti-defection"),
            _c("Outcomes of Democracy", "democracy, accountable, legitimate, economic growth"),
            _c("Development", "per capita income, hdi, human development, bmi, sustainable"),
            _c("Sectors of the Indian Economy", "primary sector, secondary, tertiary, organised, unorganised, mgnrega, gdp"),
            _c("Money and Credit", "credit, collateral, self help group, double coincidence, formal, informal, loan"),
            _c("Globalisation and the Indian Economy", "globalisation, mnc, liberalisation, wto, foreign trade"),
            _c("Consumer Rights", "consumer, copra, isi, agmark, consumer court"),
        ],
    },
    12: {
        "Physics": [
            _c("Electric Charges and Fields", "coulomb, electric field, dipole, gauss, flux, field lines, charge"),
            _c("Electrostatic Potential and Capacitance", "potential, capacitor, capacitance, dielectric, equipotential, parallel plate, energy stored"),
            _c("Current Electricity", "drift velocity, kirchhoff, wheatstone, meter bridge, potentiometer, emf, internal resistance, resistivity, ohm"),
            _c("Moving Charges and Magnetism", "biot-savart, biot savart, ampere, cyclotron, galvanometer, lorentz, solenoid, toroid, torque on loop"),
            _c("Magnetism and Matter", "bar magnet, diamagnetic, paramagnetic, ferromagnetic, hysteresis, magnetic dipole"),
            _c("Electromagnetic Induction", "faraday, lenz, eddy current, self inductance, mutual inductance, motional emf"),
            _c("Alternating Current", "lcr, impedance, resonance, transformer, power factor, rms, reactance, ac generator"),
            _c("Electromagnetic Waves", "displacement current, electromagnetic spectrum, maxwell, microwaves, x-rays"),
            _c("Ray Optics and Optical Instruments", "total internal reflection, prism, lens maker, microscope, telescope, refraction, mirror formula"),
            _c("Wave Optics", "huygens, young, double slit, interference, diffraction, polarisation, brewster, fringe width"),
            _c("Dual Nature of Radiation and Matter", "photoelectric, de broglie, work function, threshold frequency, stopping potential, einstein"),
            _c("Atoms", "bohr, rutherford, alpha scattering, hydrogen spectrum, energy level, lyman, balmer"),
            _c("Nuclei", "binding energy, mass defect, fission, fusion, nuclear force, radioactivity"),
            _c("Semiconductor Electronics", "p-n junction, pn junction, diode, rectifier, zener, logic gate, transistor, depletion layer, forward bias"),
        ],
        "Chemistry": [
            _c("Solutions", "raoult, colligative, osmotic pressure, molality, molarity, van't hoff, elevation in boiling point, depression in freezing point, henry"),
            _c("Electrochemistry", "nernst, galvanic, electrolytic, kohlrausch, conductivity, molar conductivity, emf of cell, faraday, corrosion, fuel cell"),
            _c("Chemical Kinetics", "rate of reaction, order, molecularity, half life, arrhenius, activation energy, rate constant, first order"),
            _c("The d- and f-Block Elements", "transition elements, lanthanoid, actinoid, lanthanoid contraction, kmno4, k2cr2o7, d block, f block"),
            _c("Coordination Compounds", "ligand, iupac name, isomerism, crystal field, vbt, werner, coordination number, chelate"),
            _c("Haloalkanes and Haloarenes", "sn1, sn2, haloalkane, chloroform, wurtz, finkelstein, swarts, optical activity, chirality"),
            _c("Alcohols, Phenols and Ethers", "phenol, alcohol, ether, williamson, reimer-tiemann, kolbe, lucas test, dehydration"),
            _c("Aldehydes, Ketones and Carboxylic Acids", "aldol, cannizzaro, clemmensen, wolff-kishner, tollens, fehling, haloform, rosenmund, stephen, carboxylic"),
            _c("Amines", "hofmann, gabriel, diazonium, carbylamine, hinsberg, coupling, basicity of amines"),
            _c("Biomolecules", "glucose, carbohydrate, protein, vitamin, nucleic acid, dna, rna, enzyme, denaturation, peptide"),
        ],
        "Biology": [
            _c("Sexual Reproduction in Flowering Plants", "pollen, pollination, double fertilisation, embryo sac, apomixis, polyembryony, endosperm"),
            _c("Human Reproduction", "spermatogenesis, oogenesis, menstrual cycle, placenta, fertilisation, implantation, gametogenesis"),
            _c("Reproductive Health", "contraception, std, sti, ivf, infertility, amniocentesis, mtp, art"),
            _c("Principles of Inheritance and Variation", "mendel, test cross, incomplete dominance, codominance, linkage, sex determination, pedigree, haemophilia, colour blindness"),
            _c("Molecular Basis of Inheritance", "dna replication, transcription, translation, lac operon, genetic code, human genome, dna fingerprinting, meselson"),
            _c("Evolution", "darwin, natural selection, hardy-weinberg, homologous, analogous, adaptive radiation, origin of life"),
            _c("Human Health and Disease", "immunity, antibody, aids, hiv, cancer, malaria, plasmodium, vaccine, drugs, addiction"),
            _c("Microbes in Human Welfare", "sewage, biogas, antibiotics, biofertiliser, biocontrol, fermentation, lab"),
            _c("Biotechnology: Principles and Processes", "restriction enzyme, pcr, plasmid, vector, recombinant dna, gel electrophoresis, cloning, bioreactor"),
            _c("Biotechnology and its Applications", "bt cotton, rna interference, gene therapy, transgenic, insulin, biopiracy, gmo"),
            _c("Organisms and Populations", "population, logistic growth, exponential, mutualism, parasitism, commensalism, competition, age pyramid"),
            _c("Ecosystem", "productivity, decomposition, energy flow, ecological pyramid, food chain, succession, nutrient cycling"),
            _c("Biodiversity and Conservation", "biodiversity, in situ, ex situ, hotspot, endemic, extinction, sacred groves, rivet popper"),
        ],
        "Maths": [
            _c("Relations and Functions", "reflexive, symmetric, transitive, equivalence relation, one-one, onto, bijective, injective"),
            _c("Inverse Trigonometric Functions", "sin^-1, cos^-1, tan^-1, principal value, inverse trigonometric"),
            _c("Matrices", "matrix, transpose, symmetric matrix, skew symmetric, elementary operation"),
            _c("Determinants", "determinant, adjoint, inverse of matrix, cramer, minor, cofactor, area of triangle"),
            _c("Continuity and Differentiability", "continuous, differentiable, chain rule, logarithmic differentiation, parametric, second order derivative, dy/dx"),
            _c("Application of Derivatives", "rate of change, increasing, decreasing, maxima, minima, tangent and normal, maximum, minimum"),
            _c("Integrals", "integrate, integration, definite integral, by parts, partial fractions, substitution"),
            _c("Application of Integrals", "area under curve, area bounded, area of region, parabola, ellipse"),
            _c("Differential Equations", "differential equation, order and degree, variable separable, homogeneous, linear differential, integrating factor"),
            _c("Vector Algebra", "vector, dot product, cross product, scalar product, projection, unit vector, collinear"),
            _c("Three Dimensional Geometry", "direction cosines, direction ratios, shortest distance, skew lines, line in space, 3d"),
            _c("Linear Programming", "lpp, feasible region, objective function, constraints, corner point"),
            _c("Probability", "bayes, conditional probability, random variable, probability distribution, independent events, bernoulli, binomial"),
        ],
    },
}

_STOP = {"and", "the", "of", "a", "an", "its", "to", "in", "on", "with", "do", "how", "some", "our",
         "introduction", "world", "modern", "indian", "economy", "national", "matter", "elements"}

# Question types the boards ask, by marks — used for the offline guess paper.
TYPE_TEMPLATES = {
    "Physics": ["Derivation / long answer on '{k}' ({ch})", "Numerical on '{k}' ({ch})", "Define + diagram: '{k}' ({ch})"],
    "Chemistry": ["Reaction / mechanism on '{k}' ({ch})", "Numerical or reasoning on '{k}' ({ch})", "Short answer: '{k}' ({ch})"],
    "Biology": ["Labelled diagram + explain: '{k}' ({ch})", "Difference-type question on '{k}' ({ch})", "Short note: '{k}' ({ch})"],
    "Maths": ["5-mark problem on '{k}' ({ch})", "Prove / show that — '{k}' ({ch})", "3-mark problem on '{k}' ({ch})"],
    "Science": ["Explain with diagram/equation: '{k}' ({ch})", "Reason-type question on '{k}' ({ch})", "Define and give importance: '{k}' ({ch})"],
    "Social Science": ["Long answer: '{k}' ({ch})", "Three features / reasons: '{k}' ({ch})", "Short answer / map: '{k}' ({ch})"],
}


def _keywords(ch: tuple[str, list[str]]) -> list[str]:
    name, extra = ch
    words = [w for w in re.findall(r"[a-z]+", name.lower()) if w not in _STOP and len(w) > 3]
    return extra + words


def options() -> dict[str, Any]:
    """What the PYQ page shows in its dropdowns."""
    return {"boards": [{"id": k, "name": v} for k, v in BOARDS.items()],
            "classes": {str(c): list(subs.keys()) for c, subs in CHAPTERS.items()},
            "chapters": {str(c): {s: [n for n, _ in chs] for s, chs in subs.items()} for c, subs in CHAPTERS.items()},
            "years": YEARS,
            "future": ["More boards (UP, MP, WB, ICSE …)", "Class 11 / competitive exams", "Code Runner", "NIDAN in the student app"]}


# ---------------------------------------------------------------------------
# 1. Pattern recognition on pasted papers (no AI)
# ---------------------------------------------------------------------------
_YEAR_LINE = re.compile(r"^\W*(?:year|saal|varsh|board|exam|paper)?\W*((?:19|20)\d\d)\b", re.I)
_QSPLIT = re.compile(r"(?:^|\n)\s*(?:q\.?\s*\d+|\d{1,2}\s*[.)]|\(\s*[a-z0-9]{1,3}\s*\)|[ivx]{1,4}\s*[.)])\s*", re.I)


def _split_years(text: str) -> dict[int, list[str]]:
    """Text with year headings ("2019", "Year 2019", "=== 2021 ===") -> {year: [questions]}."""
    by_year: dict[int, list[str]] = {}
    year, buf = None, []

    def flush():
        if year is not None and buf:
            qs = [q.strip(" .:-\t") for q in _QSPLIT.split("\n".join(buf))]
            # a "question" = at least 4 words; also split very long blocks on line breaks
            out = []
            for q in qs:
                parts = [p for p in q.split("\n") if len(p.split()) >= 4] if len(q) > 400 else [q]
                out += [" ".join(p.split()) for p in parts if len(p.split()) >= 4]
            by_year.setdefault(year, []).extend(out)

    for line in text.splitlines():
        m = _YEAR_LINE.match(line)
        if m and len(line.split()) <= 6:  # a heading line, not a question that mentions a year
            flush()
            year, buf = int(m.group(1)), []
        else:
            buf.append(line)
    flush()
    return by_year


def _match_chapter(q: str, chapters: list[tuple[str, list[str]]]) -> str | None:
    ql = " " + q.lower() + " "
    best, score = None, 0
    for ch in chapters:
        s = sum(2 if " " in k else 1 for k in _keywords(ch) if k in ql)  # phrases count double
        if s > score:
            best, score = ch[0], s
    return best


def _tokens(q: str) -> set[str]:
    return {w for w in re.findall(r"[a-z]{3,}", q.lower()) if w not in _STOP}


def analyze_papers(text: str, cls: int, subject: str) -> dict[str, Any] | None:
    """Real pattern recognition on pasted past papers. Returns None if no year headings were found."""
    chapters = CHAPTERS[cls][subject]
    by_year = _split_years(text)
    if not by_year:
        return None
    years = sorted(by_year)
    table: dict[str, dict[int, int]] = {n: {} for n, _ in chapters}
    all_q: list[tuple[int, str, str | None]] = []
    for y in years:
        for q in by_year[y]:
            ch = _match_chapter(q, chapters)
            all_q.append((y, q, ch))
            if ch:
                table[ch][y] = table[ch].get(y, 0) + 1

    # Repeated questions: same idea asked in DIFFERENT years (Jaccard word overlap >= 0.5).
    toks = [_tokens(q) for _, q, _ in all_q]
    groups: list[dict[str, Any]] = []
    used = set()
    for i, (yi, qi, chi) in enumerate(all_q):
        if i in used or len(toks[i]) < 3:
            continue
        ys = {yi}
        for j in range(i + 1, len(all_q)):
            if j in used or all_q[j][0] == yi or len(toks[j]) < 3:
                continue
            inter = len(toks[i] & toks[j])
            if inter / len(toks[i] | toks[j]) >= 0.5:
                ys.add(all_q[j][0])
                used.add(j)
        if len(ys) >= 2:
            groups.append({"question": qi[:300], "chapter": chi, "years": sorted(ys)})
    groups.sort(key=lambda g: -len(g["years"]))

    # Chapter score: coverage (in how many years it came) + trend (recent years weigh more).
    span = max(1, years[-1] - years[0])
    rows = []
    for name, per_year in table.items():
        coverage = len(per_year) / len(years)
        trend = sum(c * (1 + (y - years[0]) / span) for y, c in per_year.items())
        total = sum(per_year.values())
        rows.append({"chapter": name, "per_year": {str(y): per_year.get(y, 0) for y in years},
                     "years_seen": len(per_year), "total": total,
                     "score": round(coverage * 10 + trend, 2)})
    top = max((r["score"] for r in rows), default=0) or 1
    for r in rows:
        r["chance"] = "high" if r["score"] >= 0.6 * top else "medium" if r["score"] >= 0.3 * top else "low"
    rows.sort(key=lambda r: -r["score"])
    matched = sum(1 for _, _, ch in all_q if ch)
    return {"years": years, "questions_read": len(all_q), "questions_matched": matched,
            "chapters": rows, "repeated": groups[:15]}


# ---------------------------------------------------------------------------
# 2. AI prediction
# ---------------------------------------------------------------------------
class PredictedQ(BaseModel):
    question: str = Field(description="A likely board question, written exactly like a board paper question")
    chapter: str = Field(description="Chapter name from the given list")
    marks: int = Field(description="Likely marks: 1, 2, 3, 4 or 5")
    likelihood: Literal["high", "medium"] = Field(description="How likely it is to come this year")
    why: str = Field(description="One short reason from the pattern (e.g. 'asked in 6 of last 10 years')")


class PyqAI(BaseModel):
    pattern_notes: list[str] = Field(description="4-6 short observations about the board's paper pattern / trends")
    hot_chapters: list[str] = Field(description="5-7 chapter names most likely to carry the most marks")
    questions: list[PredictedQ] = Field(description="12-15 predicted questions, most likely first")


class PyqRequest(BaseModel):
    board: Literal["cbse", "jac", "bseb"] = "cbse"
    cls: Literal[10, 12] = 12
    subject: str = Field(max_length=40)
    language: Literal["english", "hinglish", "hindi"] = "hinglish"
    papers: str = Field(default="", max_length=60_000)  # optional pasted past papers
    refresh: bool = False


def _offline(req: PyqRequest, analysis: dict | None, notice: str) -> dict[str, Any]:
    """No-AI guess paper: hottest chapters (from the table, else every chapter) x question templates."""
    chapters = CHAPTERS[req.cls][req.subject]
    order = [r["chapter"] for r in analysis["chapters"] if r["total"]] if analysis else []
    order += [n for n, _ in chapters if n not in order]
    kw = {n: k for n, k in chapters}
    templates = TYPE_TEMPLATES.get(req.subject, TYPE_TEMPLATES["Science"])
    qs = []
    for i, name in enumerate(order[:12]):
        k = (kw.get(name) or [name])[0]
        qs.append({"question": templates[i % len(templates)].format(k=k, ch=name), "chapter": name,
                   "marks": [5, 3, 2][i % 3], "likelihood": "high" if i < 5 and analysis else "medium",
                   "why": "Pattern table me ye chapter upar hai" if analysis else "Syllabus ka core topic"})
    for g in (analysis or {}).get("repeated", [])[:5]:
        qs.insert(0, {"question": g["question"], "chapter": g["chapter"] or "-", "marks": 3, "likelihood": "high",
                      "why": f"Repeat hua: {', '.join(map(str, g['years']))}"})
    return {"pattern_notes": [], "hot_chapters": order[:6], "questions": qs[:15], "source": "offline", "notice": notice}


def predict(req: PyqRequest) -> dict[str, Any]:
    if req.subject not in CHAPTERS[req.cls]:
        raise LectureError("Is class ke liye ye subject abhi available nahi hai.", status=400)
    chapters = [n for n, _ in CHAPTERS[req.cls][req.subject]]
    papers = req.papers.strip()
    analysis = analyze_papers(papers, req.cls, req.subject) if papers else None
    if papers and not analysis:
        raise LectureError("Papers me saal (jaise 2019, 2020 …) nahi mila. Har paper se pehle ek line me sirf saal likho.")
    basis = "papers" if analysis else "ai-pattern"
    base = {"board": BOARDS[req.board], "cls": req.cls, "subject": req.subject, "language": req.language,
            "basis": basis, "analysis": analysis, "created_at": time.time()}

    if settings.force_demo or not settings.ai_configured:
        return {**base, **_offline(req, analysis, "AI connected nahi hai — ye offline guess hai.")}

    key = "_".join([req.board, str(req.cls), re.sub(r"\W+", "-", req.subject.lower()), req.language,
                    hashlib.sha1(papers.encode()).hexdigest()[:10] if papers else "nopapers"])
    store = get_store()
    if not req.refresh and (cached := store.get(COLLECTION, key)):
        return {**cached, "cached": True}

    if analysis:
        table = "\n".join(f"- {r['chapter']}: came in {r['years_seen']}/{len(analysis['years'])} years, "
                          f"{r['total']} questions, per year {r['per_year']}" for r in analysis["chapters"] if r["total"])
        reps = "\n".join(f"- ({', '.join(map(str, g['years']))}) {g['question']}" for g in analysis["repeated"][:10])
        evidence = (f"PATTERN FROM THE PASTED PAPERS ({analysis['years'][0]}–{analysis['years'][-1]}):\n{table}\n"
                    f"REPEATED QUESTIONS:\n{reps or '- none found'}\n"
                    "Base the prediction on THIS evidence; in `why`, quote the years/counts from it.")
    else:
        evidence = ("No papers were pasted. Use your knowledge of this board's question papers over roughly the "
                    f"last 10 years ({YEARS[0]}–{YEARS[-1]}): which chapters and question types repeat. In `why`, "
                    "describe the pattern in general words (e.g. 'asked almost every year'); do NOT invent exact "
                    "year lists or counts you are not sure of.")
    prompt = f"""You are an experienced {BOARDS[req.board]} board-exam teacher in India.
Predict the most likely questions for the coming {BOARDS[req.board]} Class {req.cls} {req.subject} board exam.
Chapters (NCERT, current syllabus) — use ONLY these names: {' | '.join(chapters)}
{evidence}
Rules: stay inside the current rationalised syllabus; mix marks (1/2/3/5) like the real paper; most likely first;
questions must be real exam-style (derivations, numericals, diagrams, reasons, differences) — no vague topics.
This is a revision guess paper, never claim it is a leaked paper.
{LANGUAGE_RULES.get(req.language, LANGUAGE_RULES['english'])} {same_language_rule(req.language)}
Keep chapter names exactly in English as given."""
    try:
        raw = gemini.generate_json([prompt], PyqAI, temperature=0.3)
    except gemini.GeminiError as exc:
        log.warning("PYQ AI failed, offline guess: %s", exc)
        return {**base, **_offline(req, analysis, "AI abhi busy hai — ye offline guess hai (pattern table se).")}

    provider = raw.pop("_provider", "gemini")
    qs = []
    for q in raw.get("questions") or []:
        text = str(q.get("question") or "").strip()
        if not text:
            continue
        marks = q.get("marks") if isinstance(q.get("marks"), int) and 1 <= q.get("marks") <= 6 else 3
        qs.append({"question": text[:600], "chapter": str(q.get("chapter") or "")[:120], "marks": marks,
                   "likelihood": "high" if q.get("likelihood") == "high" else "medium",
                   "why": str(q.get("why") or "")[:240]})
    result = {**base, "pattern_notes": [str(n)[:300] for n in (raw.get("pattern_notes") or [])][:6],
              "hot_chapters": [str(c)[:120] for c in (raw.get("hot_chapters") or [])][:7],
              "questions": qs[:15], "source": provider, "cached": False}
    try:
        store.put(COLLECTION, key, result)
    except Exception:  # storage down -> still return the prediction
        pass
    return result
