"""
visual.py — VISUAL MEMORY for every chapter (the app's theme: "Dekho. Samjho. Yaad rakho.").

WHY: the brain keeps pictures far longer than sentences (picture-superiority effect), and the oldest
memory trick — the "memory palace" (method of loci) — works by putting each idea in a place you know.
So every lesson gets a small picture story:
  - one CUE per key idea: an icon (emoji that SHOWS the idea), a vivid PICTURE to imagine, and the
    exact fact to REMEMBER;
  - a MEMORY HOOK for the whole chapter (short mnemonic / rhyme / acronym).
The frontend (VisualMemory.jsx) places the cues in the rooms of a house (door → courtyard → kitchen …)
and has a "Test karo" mode that hides the facts so the student recalls them from the pictures.

TWO SOURCES:
  - AI (Gemini, via the LectureAI schema) writes vivid, funny, Indian-everyday pictures — best quality;
  - OFFLINE (this file) builds cues from the syllabus key points with a keyword → icon table, so the
    feature works with no internet / no AI as well (clearly simpler pictures).
FLOW: curriculum.study_pack → normalize() → ensure_visual(lesson, topic) → lesson["visual_memory"].
"""
from __future__ import annotations

import re
from typing import Any

# keyword (lower-case, matched as a word start) → emoji. First match wins, so specific words come first.
ICONS: list[tuple[str, str]] = [
    ("repel", "🙅"), ("attract", "🤝"), ("suspend", "🪢"), ("north", "🧭"),
    ("magnet", "🧲"), ("pole", "🧲"), ("compass", "🧭"), ("electric", "⚡"), ("current", "⚡"), ("circuit", "🔌"),
    ("charge", "⚡"), ("light", "💡"), ("lens", "🔍"), ("mirror", "🪞"), ("reflect", "🪞"), ("sound", "🔊"),
    ("wave", "🌊"), ("heat", "🔥"), ("temperature", "🌡️"), ("fire", "🔥"), ("flame", "🔥"), ("combust", "🔥"),
    ("force", "💪"), ("friction", "🧱"), ("pressure", "🎈"), ("gravit", "🍎"), ("motion", "🏃"), ("speed", "🏎️"),
    ("energy", "🔋"), ("work", "🏋️"), ("machine", "⚙️"), ("planet", "🪐"), ("star", "⭐"), ("sun", "☀️"), ("moon", "🌙"),
    ("earth", "🌍"), ("orbit", "🛰️"), ("water", "💧"), ("evapor", "♨️"), ("rain", "🌧️"), ("cloud", "☁️"),
    ("acid", "🍋"), ("base", "🧼"), ("salt", "🧂"), ("litmus", "🧪"), ("indicator", "🧪"), ("metal", "🔩"),
    ("atom", "⚛️"), ("molecule", "🧬"), ("element", "🧪"), ("reaction", "💥"), ("carbon", "✏️"), ("gas", "💨"),
    ("cell", "🦠"), ("tissue", "🧫"), ("dna", "🧬"), ("gene", "🧬"), ("heredit", "👨‍👩‍👧"), ("evolut", "🐒"),
    ("plant", "🌱"), ("leaf", "🍃"), ("root", "🌿"), ("seed", "🌰"), ("flower", "🌸"), ("photosynth", "🌞"),
    ("animal", "🐘"), ("food", "🍛"), ("nutri", "🥗"), ("diet", "🥗"), ("vitamin", "🥕"), ("protein", "🥚"),
    ("blood", "🩸"), ("heart", "❤️"), ("breath", "🫁"), ("lung", "🫁"), ("brain", "🧠"), ("nerve", "🧠"),
    ("hormone", "💉"), ("reproduc", "🥚"), ("disease", "🦠"), ("microb", "🦠"), ("habitat", "🏞️"),
    ("fraction", "🍕"), ("ratio", "⚖️"), ("percent", "💯"), ("angle", "📐"), ("triangle", "🔺"), ("circle", "⭕"),
    ("square", "🟩"), ("area", "🟦"), ("perimeter", "📏"), ("volume", "🧊"), ("length", "📏"), ("measure", "📏"),
    ("equation", "⚖️"), ("graph", "📈"), ("probab", "🎲"), ("statistic", "📊"), ("pattern", "🔢"), ("number", "🔢"),
    ("integer", "➖"), ("polynomial", "📈"), ("trigonom", "📐"), ("sin", "📐"), ("vector", "➡️"), ("matrix", "🔲"),
    ("map", "🗺️"), ("latitude", "🌐"), ("longitude", "🌐"), ("ocean", "🌊"), ("continent", "🌏"), ("mountain", "⛰️"),
    ("river", "🏞️"), ("climate", "🌦️"), ("monsoon", "🌧️"), ("weather", "⛅"), ("atmosphere", "🌫️"), ("soil", "🟫"),
    ("resource", "⛏️"), ("mineral", "💎"), ("agricult", "🌾"), ("farm", "🚜"), ("crop", "🌾"), ("forest", "🌳"),
    ("king", "👑"), ("empire", "👑"), ("mughal", "🕌"), ("sultan", "🕌"), ("temple", "🛕"), ("harappa", "🏺"),
    ("revolution", "✊"), ("nation", "🇮🇳"), ("freedom", "🕊️"), ("gandhi", "👓"), ("british", "🎩"), ("colon", "🎩"),
    ("war", "⚔️"), ("constitution", "📜"), ("democra", "🗳️"), ("vote", "🗳️"), ("election", "🗳️"), ("parliament", "🏛️"),
    ("law", "⚖️"), ("court", "⚖️"), ("panchayat", "🏘️"), ("right", "✋"), ("money", "💰"), ("bank", "🏦"),
    ("credit", "💳"), ("market", "🛒"), ("trade", "🚢"), ("demand", "📉"), ("supply", "📦"), ("poverty", "🍚"),
    ("population", "👥"), ("migrat", "🚶"), ("city", "🏙️"), ("algorithm", "🧩"), ("data", "💾"), ("computer", "💻"),
]

ROOMS = ["Darwaza", "Aangan", "Rasoi", "Padhai ki mez", "Chhat", "Bagicha"]  # house = memory palace (frontend shows them)


def icons_in(text: str) -> list[str]:
    """Every matching icon for a text, in table order (best first)."""
    low = (text or "").lower()
    return [emo for key, emo in ICONS if re.search(r"\b" + re.escape(key), low)]


def icon_for(text: str, default: str = "💡", avoid: set[str] | None = None) -> str:
    """Best icon for the text; with `avoid`, prefer one not used yet so every cue looks different."""
    found = icons_in(text)
    for emo in found:
        if not avoid or emo not in avoid:
            return emo
    return found[0] if found else default


def _short(text: str, words: int = 16) -> str:
    w = str(text or "").split()
    return " ".join(w[:words]) + ("…" if len(w) > words else "")


def offline_cues(points: list[str], title: str = "") -> dict[str, Any]:
    """Cues without AI: one per key point (a long point is split at ';' into two cues)."""
    parts: list[str] = []
    for p in points:
        parts += [x.strip() for x in re.split(r";\s+", p) if x.strip()]
    cues, used = [], set()
    spare = ["💡", "📌", "⭐", "🔑", "🎯", "📎"]  # when nothing matches: still a DIFFERENT picture per room
    for i, part in enumerate(parts[:6]):
        # first icon that matches this idea (or the chapter) and is not used yet; else a spare one
        icon = next((e for e in icons_in(part) + icons_in(title) + spare if e not in used), "💡")
        used.add(icon)
        cues.append({
            "icon": icon,
            # simple but concrete: the icon placed in a known room of the house (method of loci)
            "picture": f"{ROOMS[i % len(ROOMS)]} mein ek bada {icon} rakha hai — use dekhte hi ye baat yaad aaye.",
            "remember": _short(part, 18),
        })
    first = "".join(c["icon"] for c in cues)
    hook = f"{first} — ghar ke kamron mein ghoomte hue har tasveer se ek baat dohrao."
    return {"visual_memory": cues, "memory_hook": hook}


def clean(raw: dict[str, Any]) -> dict[str, Any]:
    """Make the AI's cues safe to show (cut long text, drop empty ones, at most 6)."""
    out = []
    for c in raw.get("visual_memory") or []:
        if not isinstance(c, dict):
            continue
        remember = str(c.get("remember") or "").strip()[:200]
        if not remember:
            continue
        icon = str(c.get("icon") or "").strip()[:8] or icon_for(remember)
        out.append({"icon": icon, "picture": str(c.get("picture") or "").strip()[:300], "remember": remember})
    return {"visual_memory": out[:6], "memory_hook": str(raw.get("memory_hook") or "").strip()[:240]}


def ensure(lesson: dict[str, Any], points: list[str], title: str = "") -> dict[str, Any]:
    """Guarantee every lesson has a picture story: keep the AI's, or build the offline one."""
    if not lesson.get("visual_memory"):
        src = points or [c.get("explanation", "") for c in lesson.get("key_concepts", [])]
        lesson.update(offline_cues(src, title or lesson.get("title", "")))
        lesson["visual_source"] = "offline"
    else:
        lesson.setdefault("visual_source", "ai")
    return lesson
