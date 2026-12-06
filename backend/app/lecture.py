"""
lecture.py — "Lecture Lens": YouTube lecture link -> notes, quiz, mind map, 3D simulation.

STEP BY STEP (what happens when a student pastes a link):
 1. parse_video_id()        -> clean video id (also the cache key)
 2. cache check             -> already analysed? return instantly
 3. Gemini watches video    -> one call returns ALL outputs as JSON (LectureAI schema)
 4. fallback: transcript    -> if Gemini cannot open the video, send captions as text
 5. normalize()             -> fix/clamp anything odd in the AI answer
 6. save to cache + return

FLOW: main.py POST /api/lecture -> analyze_lecture() -> storage + gemini + simulations.
"""

from __future__ import annotations

import logging
import re
import time
from typing import Any

from . import demo_data, gemini, youtube
from .config import settings
from .schemas import DoubtAI, LectureAI
from .simulations import catalog_for_prompt, sanitize_simulation
from .storage import get_store

log = logging.getLogger("vidya.lecture")

COLLECTION = "lessons"

LANGUAGE_RULES = {
    "english": "Write everything in simple, clear English.",
    "hinglish": "Write everything in Hinglish (Hindi words in Roman/English script mixed with English technical terms), the way Indian college students talk.",
    "hindi": "Write everything in simple Hindi using Devanagari script; keep technical terms and formulas in English.",
}


class LectureError(Exception):
    """User-facing error (bad link, video could not be analysed)."""

    def __init__(self, message: str, status: int = 400):
        super().__init__(message)
        self.status = status


def build_prompt(language: str, transcript: str | None = None, title: str | None = None) -> str:
    # The prompt is the "brain" of the product: it tells Gemini exactly what a
    # good study pack looks like. Keep rules numbered and concrete.
    if transcript:
        source = "Below is the TRANSCRIPT of a YouTube lecture with [mm:ss] time markers."
    elif title:
        # Last fallback: video AND captions are unreachable, only the video's title is known.
        source = (f'Only the TITLE of a YouTube lecture is known: "{title}". Build the study pack for the topic '
                  "this title names, at the level a student watching it would need. You have NOT seen the video, "
                  "so set every timestamp_sec / start_sec to 0.")
    else:
        source = "Watch the attached YouTube lecture video (audio + visuals, including board/slides)."
    return f"""You are an expert teacher who turns lecture videos into a study pack for Indian college/school students.
{source}

Produce a JSON study pack:
1. title: a short clear title of the lecture topic.
2. subject: the school/college subject (Physics, Chemistry, Mathematics, Computer Science, Biology ...).
3. summary: 4-6 sentences explaining the whole lecture.
4. notes: 4-10 sections in the order taught. timestamp_sec = the second in the video where the section starts. 2-5 crisp bullet points each, include formulas exactly.
5. key_concepts: 4-8 important terms with one-line explanations.
6. quiz: exactly 6 multiple-choice questions that test UNDERSTANDING (not trivia), each with exactly 4 options, the 0-based answer_index, a one-line explanation, the concept tested, and timestamp_sec where it is taught. Spread correct answers across positions.
7. mindmap_root + mindmap: 3-6 branches, each with 2-5 short children (max 6 words each).
8. simulation: pick the ONE template below that best lets the student EXPERIMENT with the main concept, and set params to values that match the lecture's example. If none fits, use template_id "none" with empty params.
Templates:
{catalog_for_prompt()}

Rules: be factually correct; do not invent content that is not in the lecture except to fix clear mistakes; timestamps must be within the video length.
Language: {LANGUAGE_RULES.get(language, LANGUAGE_RULES['english'])}
""" + (f"\nTRANSCRIPT:\n{transcript}" if transcript else "")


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
    }


def short_reason(err: Exception) -> str:
    """One-line, key-free reason for an AI failure, shown in the error so we can tell
    'quota over' from 'bad key' from 'video blocked' without opening server logs."""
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
        # 403 on a video usually means YouTube/Gemini may not open THAT video (private/blocked),
        # not a bad key — the same key still answers doubts.
        return "Gemini was not allowed to open this video (403) - private, members-only or blocked"
    if "not found" in low and "model" in low:
        return "Gemini model name not available for this key"
    return msg[:160]


def analyze_lecture(url: str, language: str = "english", refresh: bool = False, demo: bool = False) -> dict[str, Any]:
    video_id = youtube.parse_video_id(url)
    if not video_id:
        raise LectureError("Please paste a valid YouTube video link (youtube.com/watch?v=..., youtu.be/..., or /shorts/...).")

    # Demo path: no AI available OR explicitly asked for — clearly labelled sample data.
    if demo or settings.force_demo or not settings.ai_configured:
        title = youtube.fetch_title(video_id) if not settings.force_demo else None
        key = demo_data.demo_key(title or "")
        lesson = normalize(demo_data.demo_lesson(title or ""))
        lesson.update({"id": f"demo-{key}-{video_id}", "video_id": None, "url": None, "language": language,
                       "source": "demo", "created_at": time.time(),
                       "notice": "Sample lesson shown because the AI is not connected. It is NOT generated from your video."})
        return lesson

    store = get_store()
    cache_key = f"{video_id}_{language}"
    if not refresh:
        cached = store.get(COLLECTION, cache_key)
        if cached:
            cached["cached"] = True
            return cached

    canonical = youtube.canonical_url(video_id)
    source = "gemini-video"
    try:
        # Main path: Gemini watches the video directly (sees the board/slides too).
        raw = gemini.generate_json([gemini.youtube_part(canonical), build_prompt(language)], LectureAI)
    except gemini.GeminiError as video_err:
        log.warning("Video analysis failed for %s (%s) — trying transcript", video_id, video_err)
        # Fallback 1: captions (text) — works with Gemini OR Nemotron.
        transcript = youtube.fetch_transcript(video_id)
        # Fallback 2: only the video title (YouTube oEmbed) — topic-level pack, clearly labelled in the UI.
        title = None if transcript else youtube.fetch_title(video_id)
        if not transcript and not title:
            raise LectureError(
                "Could not open this video (private, age-restricted or blocked). Try another lecture, or use "
                f"Class 6–12 to study the topic. [reason: {short_reason(video_err)}]", status=502) from video_err
        source = "gemini-transcript" if transcript else "gemini-title"
        try:
            raw = gemini.generate_json([build_prompt(language, transcript, title)], LectureAI)
        except gemini.GeminiError as tr_err:
            raise LectureError(f"AI is busy right now. Please try again in a minute. [reason: {short_reason(tr_err)}]",
                               status=502) from tr_err

    provider = raw.pop("_provider", "gemini")
    source = source.replace("gemini", provider)  # e.g. "nemotron-transcript" when the backup answered
    lesson = normalize(raw)
    if not lesson["notes"] and not lesson["quiz"]:
        raise LectureError("The AI could not build a study pack from this video. Please try another one.", status=502)

    lesson.update({"id": cache_key, "video_id": video_id, "url": canonical, "language": language,
                   "source": source, "created_at": time.time(), "cached": False})
    try:
        store.put(COLLECTION, cache_key, lesson)
    except Exception as exc:  # cache failure must never lose the user's result
        log.warning("Could not cache lesson %s: %s", cache_key, exc)
    return lesson


def get_lesson(lesson_id: str) -> dict[str, Any] | None:
    """Open a lesson from the 'Recently analysed' list without calling Gemini again."""
    return get_store().get(COLLECTION, lesson_id)


def recent_lessons(limit: int = 12) -> list[dict[str, Any]]:
    """Small cards for the 'Recently analysed' list on the home page."""
    items = get_store().list(COLLECTION, limit=limit)
    return [{"id": i.get("id"), "title": i.get("title"), "subject": i.get("subject"), "video_id": i.get("video_id"),
             "language": i.get("language"), "url": i.get("url"), "created_at": i.get("created_at")} for i in items]


# ---------------------------------------------------------------------------
# "Doubt poochho" — ask a question about an analysed lecture.
# WHY: students get stuck on ONE line of a lecture; instead of re-watching 40 minutes,
# they type the doubt and get an answer + the exact second to re-watch.
# FLOW: main.py POST /api/doubt -> ask_doubt() -> Gemini (video) -> fallback: notes as context.
# ---------------------------------------------------------------------------
def _lesson_context(lesson: dict[str, Any]) -> str:
    """The study pack as plain text — a cheap, reliable context if the video can't be used."""
    lines = [f"Title: {lesson.get('title')}", f"Summary: {lesson.get('summary')}"]
    for n in lesson.get("notes") or []:
        lines.append(f"[{n.get('timestamp_sec', 0)}s] {n.get('heading')}: " + " | ".join(n.get("points") or []))
    for c in lesson.get("key_concepts") or []:
        lines.append(f"{c.get('term')}: {c.get('explanation')}")
    return "\n".join(lines)[:20_000]


def _offline_answer(lesson: dict, question: str, source: str) -> dict[str, Any]:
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
    if source == "offline":
        answer = "(AI is busy, so this answer is from the chapter notes.)\n" + answer
    return {"answer": answer, "timestamp_sec": -1, "follow_up": "", "source": source}


def ask_doubt(lesson_id: str, question: str, language: str = "english") -> dict[str, Any]:
    from . import curriculum  # lazy import (curriculum imports this module)

    lesson = get_lesson(lesson_id) or curriculum.get_topic_pack(lesson_id) or demo_data.demo_lesson_by_id(lesson_id)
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
    if not lesson or lesson.get("source") == "demo" or settings.force_demo or not settings.ai_configured:
        return _offline_answer(lesson, question, "demo")

    prompt = (f"A student watching this lecture asks: \"{question}\"\n"
              "Answer like a patient teacher using the lecture's own explanation and examples. "
              "Keep it SHORT and EASY: at most 5 short sentences, simple everyday words, one small "
              "real-life example, no jargon (if a term is needed, explain it in brackets). "
              "Write plain text only — no markdown, no LaTeX, no long formulas. "
              "If the lecture does not cover it, say so briefly and answer from standard textbook knowledge. "
              "Give the second in the video where it is best explained (-1 if not covered). "
              f"{LANGUAGE_RULES.get(language, LANGUAGE_RULES['english'])}")
    source = "gemini-video"
    try:
        if not lesson.get("url"):
            raise gemini.GeminiError("lesson has no video")
        raw = gemini.generate_json([gemini.youtube_part(lesson["url"]), prompt], DoubtAI, temperature=0.2)
    except gemini.GeminiError:
        source = "gemini-notes"
        try:
            raw = gemini.generate_json([f"LECTURE STUDY PACK:\n{_lesson_context(lesson)}\n\n{prompt}"], DoubtAI,
                                       temperature=0.2)
        except gemini.GeminiError as exc:
            # Both AIs down (quota / timeout): never show the student an error — answer from the
            # chapter's own key points instead, and say honestly that the AI was busy.
            log.warning("Doubt AI failed, answering offline: %s", exc)
            return _offline_answer(lesson, question, "offline")
    source = source.replace("gemini", raw.pop("_provider", "gemini"))
    ts = raw.get("timestamp_sec")
    return {"answer": str(raw.get("answer") or "")[:2000],
            "timestamp_sec": int(ts) if isinstance(ts, int) and ts >= 0 else -1,
            "follow_up": str(raw.get("follow_up") or "")[:300], "source": source}
