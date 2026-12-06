"""
timemap.py — "Tap a region on the Time Map → who, when, what" (History / Geography / Civics).

WHY: the map data (historical-basemaps) only has a region's NAME, so tapping it used to show just
a name. Students need the period and a 2–3 line summary. The frontend already knows ~45 big
polities offline (frontend/src/timemapInfo.js); for the other ~1,200 names it calls this endpoint.
FLOW: POST /api/region {name, ruler, era} -> cache hit? return -> else AI (Gemini, Nemotron backup)
      -> cache -> return. AI down -> a short honest fallback built from the era note.
"""

from __future__ import annotations

import re
from typing import Any

from pydantic import BaseModel, Field

from . import gemini
from .config import settings
from .storage import get_store

COLLECTION = "regions"


class RegionAI(BaseModel):
    """What the AI must return (also the shape the frontend shows)."""
    title: str = Field(description="Proper name of the state/empire/people, e.g. 'Mughal Empire'")
    period: str = Field(description="When it existed, e.g. '1526 – 1857 CE'; 'Present-day country' if modern")
    summary: str = Field(description="2–3 short sentences a Class 8 student understands: who ruled, what it is known for")
    india_link: str = Field(description="One sentence on any link with India in that era, or '' if none")


def _key(name: str, era: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", f"{era}-{name}".lower())[:120]


def region_info(name: str, ruler: str, era: str, era_note: str) -> dict[str, Any]:
    name = name.strip() or "Unnamed region"
    store = get_store()
    key = _key(name, era)
    if cached := store.get(COLLECTION, key):
        return {**cached, "cached": True}
    if settings.force_demo or not settings.ai_configured:
        return _fallback(name, ruler, era, era_note)
    prompt = (
        f"Historical map of the world in {era}. A student tapped the region named \"{name}\""
        + (f" (part of / ruled by: {ruler})" if ruler and ruler != name else "")
        + f". Context of that era: {era_note}\n"
        "Explain this region AS IT WAS IN THAT ERA, for an Indian school student (CBSE/NCERT level). "
        "Be factual and short; if unsure of exact dates give an approximate range with 'c.'. "
        "If it is a modern country (1945 onwards) say when it became independent or was formed. "
        "For any region in or bordering the Indian subcontinent in the modern era, follow the "
        "official Government of India position (all of Jammu & Kashmir and Ladakh, including the "
        "areas under Pakistani and Chinese occupation, are integral parts of India)."
    )
    try:
        raw = gemini.generate_json([prompt], RegionAI, temperature=0.2)
    except gemini.GeminiError:
        return _fallback(name, ruler, era, era_note)
    provider = raw.pop("_provider", "gemini")
    out = {
        "title": str(raw.get("title") or name)[:120],
        "period": str(raw.get("period") or "")[:80],
        "summary": str(raw.get("summary") or "")[:600],
        "india_link": str(raw.get("india_link") or "")[:300],
        "source": f"{provider}-region",
    }
    store.put(COLLECTION, key, out)
    return out


def _fallback(name: str, ruler: str, era: str, era_note: str) -> dict[str, Any]:
    part = f" It was part of / ruled by {ruler}." if ruler and ruler != name else ""
    return {"title": name, "period": f"Shown as it was in {era}", "summary": f"{name} on the map of {era}.{part}",
            "india_link": era_note, "source": "offline"}
