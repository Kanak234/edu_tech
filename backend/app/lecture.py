"""
lecture.py — shared lesson helpers + "Ask a doubt".

VIDYA no longer takes YouTube videos (Dec 2026: Gemini could not open videos reliably and
captions were blocked on the server). Every lesson now comes from the Class 6–12 syllabus
(curriculum.py). This file keeps what those lessons share:
  normalize()     -> fix/clamp anything odd in an AI study pack
  short_reason()  -> one-line, key-free reason for an AI failure
  ask_doubt()     -> student question -> AI answer (Gemini, Nemotron backup, chapter-notes fallback)
FLOW: main.py POST /api/doubt -> ask_doubt() -> gemini.generate_json() (text only).
"""

from __future__ import annotations

import logging
import re
import time
from typing import Any

from . import gemini, visual
from .langdetect import detect_language, same_language_rule
from .config import settings
from .schemas import DoubtAI, LectureAI
from .simulations import sanitize_simulation
from .storage import get_store

log = logging.getLogger("vidya.lecture")

COLLECTION = "lessons"

LANGUAGE_RULES = {
    "english": "Write everything in simple, clear English.",
    "hinglish": "Write everything in Hinglish (Hindi words in Roman/English script mixed with English technical terms), the way Indian college students talk.",
    "hindi": "Write everything in simple Hindi using Devanagari script; keep technical terms and formulas in English.",
}


class LectureError(Exception):
    """User-facing error (unknown topic, AI could not build a pack)."""

    def __init__(self, message: str, status: int = 400):
        super().__init__(message)
        self.status = status


def _clip(text: Any, limit: int) -> str:
    return str(text or "").strip()[:limit]


def normalize(raw: dict[str, Any]) -> dict[str, Any]:
    """
    Clean the AI result so the UI never crashes:
    - quiz questions without exactly 4 options / bad answer index are dropped
    - negative timestamps become 0, very long strings are cut
    - simulation params are clamped (see simulations.py)
    """
    notes = []
    for n in raw.get("notes") or []:
        points = [_clip(p, 400) for p in (n.get("points") or []) if str(p).strip()]
        if points:
            notes.append({"timestamp_sec": max(0, int(n.get("timestamp_sec") or 0)),
                          "heading": _clip(n.get("heading"), 160), "points": points[:8]})

    quiz = []
    for q in raw.get("quiz") or []:
        options = [_clip(o, 300) for o in (q.get("options") or [])]
        idx = q.get("answer_index")
        if len(options) != 4 or not isinstance(idx, int) or not 0 <= idx < 4:
            continue  # unusable question -> drop instead of showing a broken one
        quiz.append({"question": _clip(q.get("question"), 500), "options": options, "answer_index": idx,
                     "explanation": _clip(q.get("explanation"), 600), "concept": _clip(q.get("concept"), 120),
                     "timestamp_sec": max(0, int(q.get("timestamp_sec") or 0))})

    mindmap = [{"label": _clip(b.get("label"), 80),
                "children": [_clip(c, 80) for c in (b.get("children") or []) if str(c).strip()][:6]}
               for b in (raw.get("mindmap") or []) if str(b.get("label") or "").strip()][:8]

    return {
        "title": _clip(raw.get("title"), 200) or "Untitled lecture",
        "subject": _clip(raw.get("subject"), 80),
        "summary": _clip(raw.get("summary"), 3000),
        "notes": notes,
        "key_concepts": [{"term": _clip(c.get("term"), 120), "explanation": _clip(c.get("explanation"), 500)}
                         for c in (raw.get("key_concepts") or []) if str(c.get("term") or "").strip()][:12],
        "quiz": quiz[:10],
        "mindmap_root": _clip(raw.get("mindmap_root"), 80) or _clip(raw.get("title"), 80),
        "mindmap": mindmap,
        "simulation": sanitize_simulation(raw.get("simulation")),
        **visual.clean(raw),  # visual memory cues (picture story) — see visual.py
    }


def short_reason(err: Exception) -> str:
    """One-line, key-free reason for an AI failure, shown in the error so we can tell
    'quota over' from 'bad key' from 'model retired' without opening server logs."""
    msg = str(err)
    low = msg.lower()
    if "not configured" in low:
        return "Gemini key not set on the server"
    if "no longer available" in low:
        return "this Gemini model was retired by Google - set GEMINI_MODEL=gemini-3.8-flash"
    if "429" in msg or "resource_exhausted" in low or "quota" in low:
        return "Gemini free quota used up (429) - wait a minute or use another key"
    if "api key not valid" in low or "api_key_invalid" in low or "invalid api key" in low:
        return "Gemini API key rejected - check GEMINI_API_KEY on Vercel"
    if "permission_denied" in low or "403" in msg:
        return "Gemini refused the request (403)"
    if "not found" in low and "model" in low:
        return "Gemini model name not available for this key"
    return msg[:160]


def get_lesson(lesson_id: str) -> dict[str, Any] | None:
    """Open a saved lesson (study pack) without calling the AI again."""
    return get_store().get(COLLECTION, lesson_id)


# ---------------------------------------------------------------------------
# "Ask a doubt" — a question about a chapter / study pack.
# WHY: students get stuck on ONE idea; they type or speak the doubt and get a short answer.
# FLOW: main.py POST /api/doubt -> ask_doubt() -> AI with the chapter as context -> fallback: notes.
# ---------------------------------------------------------------------------
def _lesson_context(lesson: dict[str, Any]) -> str:
    """The study pack as plain text — the context the AI answers from."""
    lines = [f"Title: {lesson.get('title')}", f"Summary: {lesson.get('summary')}"]
    for n in lesson.get("notes") or []:
        lines.append(f"[{n.get('timestamp_sec', 0)}s] {n.get('heading')}: " + " | ".join(n.get("points") or []))
    for c in lesson.get("key_concepts") or []:
        lines.append(f"{c.get('term')}: {c.get('explanation')}")
    return "\n".join(lines)[:20_000]


def _offline_answer(lesson: dict, question: str, source: str) -> dict[str, Any]:
    # (chapter notes are stored in English; only the short notice follows the question's language)
    """Answer without AI: pick the lesson's key concept that shares the most words with the question."""
    stop = {"the", "a", "an", "is", "are", "what", "why", "how", "of", "in", "to", "do", "does", "and", "when",
            "kya", "hai", "hota", "hoti", "kaise", "kyun", "ka", "ki", "ke", "me", "mein", "se"}
    q_words = set(re.findall(r"[a-z0-9]+", question.lower())) - stop
    concepts = (lesson or {}).get("key_concepts", [])
    best, best_score = None, 0
    for c in concepts:
        text = f"{c.get('term', '')} {c.get('explanation', '')}".lower()
        score = len(q_words & set(re.findall(r"[a-z0-9]+", text)))
        if score > best_score:
            best, best_score = c, score
    if best:
        answer = f"{best['term']}: {best['explanation']}"
    elif concepts:
        # No word matched: give the chapter's main points so the student still has something to read.
        answer = "Main points of this chapter:\n" + "\n".join(
            f"• {c.get('term', '')}: {c.get('explanation', '')}" for c in concepts[:4])
    else:
        answer = "Please open the Notes tab of this topic — the answer is explained there."
    lang = detect_language(question)
    if source == "offline":
        busy = {"hinglish": "(AI abhi busy hai, isliye ye jawab chapter notes se hai.)",
                "hindi": "(AI अभी व्यस्त है, इसलिए यह जवाब पाठ के नोट्स से है।)"}.get(
            lang, "(AI is busy, so this answer is from the chapter notes.)")
        answer = busy + "\n" + answer
    return {"answer": answer, "timestamp_sec": -1, "follow_up": "", "source": source, "language": lang}


def ask_doubt(lesson_id: str, question: str, language: str = "english", mode: str = "answer") -> dict[str, Any]:
    from . import curriculum  # lazy import (curriculum imports this module)

    lesson = get_lesson(lesson_id) or curriculum.get_topic_pack(lesson_id)
    if not lesson and lesson_id.startswith("topic:"):
        # "Ask a question" straight from the Class 6–12 library: the topic's key points are the context
        t = curriculum.TOPIC_BY_ID.get(lesson_id[len("topic:"):])
        lesson = {**curriculum._demo_pack(t), "source": "topic"} if t else None
        if lesson:
            prefix = f"(Class {t['cls']} {t['subject']}, NCERT level) "
            question = prefix + question
    if not lesson and lesson_id.startswith("topic-demo-"):
        t = curriculum.TOPIC_BY_ID.get(lesson_id[len("topic-demo-"):])
        lesson = {**curriculum._demo_pack(t), "source": "demo"} if t else None
    question = question.strip()
    # SAME-LANGUAGE ANSWER (judges' feedback, 11 Dec): the language of the QUESTION decides the
    # language of the answer, not the dropdown. We detect it from the student's own words (the
    # "(Class X ...)" prefix we add above is English, so we look only at the part after it).
    asked = question.split(") ", 1)[1] if question.startswith("(Class ") and ") " in question else question
    language = detect_language(asked)
    lang_rule = f"{LANGUAGE_RULES.get(language, LANGUAGE_RULES['english'])} {same_language_rule(language)}"
    if not lesson or lesson.get("source") == "demo" or settings.force_demo or not settings.ai_configured:
        return _offline_answer(lesson, question, "demo")

    if mode == "guided":
        # SEEKHO MODE (learning science, as in Gemini Guided Learning / Khanmigo): do NOT hand over
        # the answer. Give the first step only and ask the student one guiding question, so the
        # student does the thinking. The student can still tap "Poora jawab dikhao" (answer mode).
        prompt = (f"A student studying this chapter asks: \"{question}\"\n"
                  "Act as a Socratic tutor. Do NOT give the final answer. In `answer`, write at most "
                  "3 short sentences: what the question is really asking, the ONE idea from the chapter "
                  "needed, and the first small step. In `follow_up`, ask ONE simple guiding question the "
                  "student can answer to reach the next step. Simple everyday words, plain text only. "
                  "Set timestamp_sec to -1. "
                  f"{lang_rule}")
    else:
        prompt = None
    prompt = prompt or (f"A student studying this chapter asks: \"{question}\"\n"
              "Answer like a patient teacher using the chapter's own explanation and examples. "
              "Keep it SHORT and EASY: at most 5 short sentences, simple everyday words, one small "
              "real-life example, no jargon (if a term is needed, explain it in brackets). "
              "Write plain text only — no markdown, no LaTeX, no long formulas. "
              "If the chapter does not cover it, answer from standard NCERT textbook knowledge. "
              "Set timestamp_sec to -1. "
              f"{lang_rule}")
    source = "gemini-notes"
    try:
        raw = gemini.generate_json([f"CHAPTER STUDY PACK:\n{_lesson_context(lesson)}\n\n{prompt}"], DoubtAI,
                                   temperature=0.2)
    except gemini.GeminiError as exc:
        # Both AIs down (quota / timeout): never show the student an error — answer from the
        # chapter's own key points instead, and say honestly that the AI was busy.
        log.warning("Doubt AI failed, answering offline: %s", exc)
        return _offline_answer(lesson, question, "offline")
    source = source.replace("gemini", raw.pop("_provider", "gemini"))
    return {"answer": str(raw.get("answer") or "")[:2000],
            "timestamp_sec": -1,  # no video any more
            "follow_up": str(raw.get("follow_up") or "")[:300], "source": source, "mode": mode,
            "language": language}  # the UI shows "Answer in: Hinglish" so judges see it worked
