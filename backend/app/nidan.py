"""
nidan.py — NIDAN: AI diagnosis of a child's worksheet (subtraction / reading).

WHAT IT DOES: a teacher takes a photo of a child's answer sheet -> Gemini reads the
handwriting, marks each answer, and (most importantly) finds the PATTERN behind
the mistakes (e.g. "always subtracts smaller digit from larger" = borrowing not
understood). Then it creates targeted practice questions, a teacher tip and a
simple Hindi message for the parent.

WHY PATTERNS, NOT JUST MARKS: marks only say "3/5 wrong"; the pattern tells the
teacher WHAT to teach next. That is the core idea of NIDAN (= diagnosis).

FLOW: main.py POST /api/nidan (multipart photo) -> diagnose() -> Gemini vision ->
normalize -> saved as a report -> teacher dashboard reads list_reports().
"""

from __future__ import annotations

import logging
import time
import uuid
from typing import Any

from . import demo_data, gemini
from .config import settings
from .schemas import NidanAI
from .storage import get_store

log = logging.getLogger("vidya.nidan")

COLLECTION = "nidan_reports"
ALLOWED_TYPES = {"image/jpeg", "image/png", "image/webp"}

SUBJECT_HINTS = {
    "auto": "Detect the subject yourself.",
    "subtraction": "The worksheet is 2-3 digit SUBTRACTION. Typical error types: smaller_from_larger (no borrowing), borrow_not_reduced (borrowed but forgot to reduce the tens), place_value_misalignment, basic_fact_error, operation_confusion (added instead), zero_in_minuend_error, careless_copy_error.",
    "addition": "The worksheet is ADDITION. Typical error types: carry_forgotten, place_value_misalignment, basic_fact_error, operation_confusion, careless_copy_error.",
    "reading_hindi": "The worksheet is HINDI READING/WRITING (dictation or reading test). Typical error types: matra_error, similar_letter_confusion (e.g. ब/व, स/श), half_letter_error, word_skipped, letter_reversal, substitution.",
    "reading_english": "The worksheet is ENGLISH READING/WRITING (dictation or spelling). Typical error types: letter_reversal (b/d, p/q), phonetic_spelling, vowel_confusion, letter_omission, word_skipped, substitution.",
}


class NidanError(Exception):
    def __init__(self, message: str, status: int = 400):
        super().__init__(message)
        self.status = status


def build_prompt(subject: str, grade: str) -> str:
    return f"""You are an expert foundational-learning (FLN) teacher in India diagnosing a child's worksheet.
The photo shows a Grade {grade or 'unknown'} child's handwritten work. {SUBJECT_HINTS.get(subject, SUBJECT_HINTS['auto'])}

Do this carefully:
1. transcription: read every problem and the child's written answer exactly as written (even if wrong).
2. items: for each problem, compute the correct answer yourself, mark is_correct, and give a snake_case error_type ("none" if correct) with a one-line explanation of HOW the child got their answer.
3. error_patterns: group the wrong items by error_type with counts and a description of the pattern.
4. learning_level: one short phrase saying what the child can and cannot do yet.
5. root_cause: the misconception behind the main pattern, in 1-2 sentences.
6. practice: exactly 5 practice questions that target the main pattern, from easy to harder, each with answer and a hint.
7. teacher_tip: one concrete classroom activity (use local, low-cost materials).
8. parent_message_hindi: 2-3 very simple Hindi sentences written in Roman script, encouraging, no jargon.
If the image is unreadable or not a worksheet, return empty items and say so in root_cause.
Never guess a child's name; never include personal data."""


def normalize(raw: dict[str, Any]) -> dict[str, Any]:
    items = []
    for it in raw.get("items") or []:
        items.append({
            "question": str(it.get("question") or "")[:200],
            "child_answer": str(it.get("child_answer") or "")[:200],
            "correct_answer": str(it.get("correct_answer") or "")[:200],
            "is_correct": bool(it.get("is_correct")),
            "error_type": str(it.get("error_type") or "none").strip().lower().replace(" ", "_")[:60],
            "explanation": str(it.get("explanation") or "")[:500],
        })
    # Recount patterns from the items ourselves — never trust AI arithmetic for the dashboard.
    counts: dict[str, int] = {}
    for it in items:
        if not it["is_correct"] and it["error_type"] != "none":
            counts[it["error_type"]] = counts.get(it["error_type"], 0) + 1
    descriptions = {str(p.get("error_type", "")).strip().lower().replace(" ", "_"): str(p.get("description") or "")
                    for p in (raw.get("error_patterns") or [])}
    patterns = [{"error_type": k, "count": v, "description": descriptions.get(k, "")[:400]}
                for k, v in sorted(counts.items(), key=lambda kv: -kv[1])]
    correct = sum(1 for it in items if it["is_correct"])
    return {
        "detected_subject": str(raw.get("detected_subject") or "other")[:40],
        "transcription": str(raw.get("transcription") or "")[:3000],
        "items": items[:40],
        "score": {"correct": correct, "total": len(items)},
        "error_patterns": patterns,
        "learning_level": str(raw.get("learning_level") or "")[:200],
        "root_cause": str(raw.get("root_cause") or "")[:600],
        "practice": [{"question": str(p.get("question") or "")[:300], "answer": str(p.get("answer") or "")[:100],
                      "hint": str(p.get("hint") or "")[:300]} for p in (raw.get("practice") or [])][:8],
        "teacher_tip": str(raw.get("teacher_tip") or "")[:600],
        "parent_message_hindi": str(raw.get("parent_message_hindi") or "")[:600],
    }


def diagnose(image: bytes, mime_type: str, *, student: str = "", grade: str = "", subject: str = "auto",
             demo: bool = False) -> dict[str, Any]:
    subject = subject if subject in SUBJECT_HINTS else "auto"
    student = (student or "").strip()[:40] or "Student"  # first name / roll no only (data minimisation)

    if demo or settings.force_demo or not settings.ai_configured:
        report = normalize(demo_data.demo_nidan())
        source = "demo"
    else:
        if mime_type not in ALLOWED_TYPES:
            raise NidanError("Please upload a JPG, PNG or WEBP photo of the worksheet.")
        if not image:
            raise NidanError("The uploaded photo is empty.")
        # SEC-05: don't trust the browser's label — check the file's real first bytes ("magic number").
        real = sniff_image(image)
        if real is None:
            raise NidanError("This file is not a real JPG, PNG or WEBP image.")
        mime_type = real
        if len(image) > settings.max_image_mb * 1024 * 1024:
            raise NidanError(f"Photo is too large (max {settings.max_image_mb} MB).", status=413)
        try:
            raw = gemini.generate_json([gemini.image_part(image, mime_type), build_prompt(subject, grade)], NidanAI,
                                       temperature=0.1)
        except gemini.GeminiError as exc:
            raise NidanError(f"AI diagnosis failed: {exc}", status=502) from exc
        raw.pop("_provider", None)  # vision is always Gemini (Nemotron backup is text-only)
        report = normalize(raw)
        source = "gemini-vision"

    report.update({"id": uuid.uuid4().hex[:12], "student": student, "grade": str(grade)[:10],
                   "subject": subject, "source": source, "created_at": time.time()})
    if source != "demo":  # demo reports are not saved, so the dashboard only shows real diagnoses
        try:
            get_store().put(COLLECTION, report["id"], report)
        except Exception as exc:  # saving must NEVER hide the diagnosis from the student
            log.warning("Could not save NIDAN report: %s", exc)
            report["notice"] = "Report shown but not saved to the teacher dashboard (storage problem)."
    return report


def sniff_image(data: bytes) -> str | None:
    """Return the true image type from its signature bytes, or None if it is not JPG/PNG/WEBP."""
    if data[:3] == b"\xff\xd8\xff":
        return "image/jpeg"
    if data[:8] == b"\x89PNG\r\n\x1a\n":
        return "image/png"
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "image/webp"
    return None


def list_reports(limit: int = 100) -> list[dict[str, Any]]:
    """Reports for the dashboard. Reports older than REPORT_RETENTION_DAYS are deleted here
    automatically (SEC-06 retention), so children's data is not kept forever."""
    store = get_store()
    cutoff = time.time() - settings.report_retention_days * 86400
    keep = []
    for r in store.list(COLLECTION, limit=limit):
        if r.get("created_at", time.time()) < cutoff:
            store.delete(COLLECTION, r["id"])
        else:
            keep.append(r)
    return keep


def class_summary(reports: list[dict[str, Any]]) -> dict[str, Any]:
    """
    Teacher dashboard data: which error types are most common across the class and
    which students have them. This is the 'heatmap' (rows = students, cols = errors).
    """
    error_totals: dict[str, int] = {}
    students: dict[str, dict[str, int]] = {}
    for r in reports:
        row = students.setdefault(r.get("student") or "Student", {})
        for p in r.get("error_patterns") or []:
            et, c = p.get("error_type"), int(p.get("count") or 0)
            if not et:
                continue
            error_totals[et] = error_totals.get(et, 0) + c
            row[et] = row.get(et, 0) + c
    columns = [k for k, _ in sorted(error_totals.items(), key=lambda kv: -kv[1])]
    # GAP FIX numbers for the teacher: how many children re-practised and how many of them
    # improved (practice % > worksheet %). Percent, because the two tests can have different lengths.
    rechecked = [r for r in reports if r.get("recheck") and (r.get("score") or {}).get("total")]
    improved = sum(
        1 for r in rechecked
        if r["recheck"]["correct"] / r["recheck"]["total"] > r["score"]["correct"] / r["score"]["total"]
    )
    return {"columns": columns, "error_totals": error_totals,
            "rows": [{"student": s, "counts": counts} for s, counts in sorted(students.items())],
            "reports": len(reports), "rechecked": len(rechecked), "improved": improved}


def save_recheck(report_id: str, correct: int, total: int, first_try: int = 0) -> dict[str, Any]:
    """
    GAP FIX (Diagnose -> Fix -> VERIFY): store the child's practice score on the same report.
    WHY on the same report: the dashboard can then show BEFORE (worksheet) -> AFTER (practice)
    side by side, which is the proof that the diagnosis actually helped.
    Only the latest re-check is kept (the teacher cares about "where is the child now").
    FLOW: main.py POST /api/nidan/reports/{id}/recheck -> here -> store.put -> class_summary().
    """
    if correct > total or first_try > correct:
        raise NidanError("Score is not valid.", status=422)
    store = get_store()
    report = store.get(COLLECTION, report_id)
    if not report:
        # Demo / unsaved reports have no record: the student still sees the result on screen.
        raise NidanError("Report not found.", status=404)
    report["recheck"] = {"correct": correct, "total": total, "first_try": first_try, "at": time.time()}
    store.put(COLLECTION, report_id, report)
    return {"id": report_id, "before": report.get("score"), "after": report["recheck"]}


def sample_reports() -> list[dict[str, Any]]:
    """TEST DATA for the demo dashboard: 4 labelled SAMPLE worksheets (never saved, source="sample").
    WHY: an empty dashboard shows nothing on stage. Each row says "Sample" in the UI, so we never
    pass made-up children off as real ones (no fake claims). Built from the demo diagnosis."""
    now = time.time()
    rows = [  # (student, before correct, after-practice correct or None, extra error type)
        ("Aarav (sample)", 2, 4, None), ("Priya (sample)", 1, 3, "borrow_not_reduced"),
        ("Rohan (sample)", 4, 5, None), ("Sneha (sample)", 2, None, "zero_in_minuend_error"),
    ]
    out = []
    for i, (name, before, after, extra) in enumerate(rows):
        r = demo_data.demo_nidan()
        if extra:
            r["error_patterns"] = r["error_patterns"] + [{"error_type": extra, "count": 1,
                                                          "description": "Sample extra pattern."}]
        r.update({"id": f"sample{i}", "student": name, "grade": "3", "subject": "subtraction",
                  "source": "sample", "sample": True, "created_at": now - (i + 1) * 3600,
                  "score": {"correct": before, "total": 5}})
        if after is not None:
            r["recheck"] = {"correct": after, "total": 5, "first_try": max(0, after - 1), "at": now - i * 1800}
        out.append(r)
    return out


def delete_report(report_id: str) -> bool:
    return get_store().delete(COLLECTION, report_id)
