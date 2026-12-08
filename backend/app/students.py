"""
students.py — "Kitne students ne VIDYA use kiya?" — usage per student, saved in Firestore.

WHAT IS SAVED (data minimisation, India DPDP Act basics):
  - a random device id (made in the browser, no phone/email/login)
  - first name / roll no + class ONLY if the student typed them in "Join your class" (optional)
  - counts: chapters opened, quizzes taken, total score, and the last few activities
  NOT saved: doubts, photos, IP address, location, contacts.
Records older than REPORT_RETENTION_DAYS (90) are deleted automatically, like NIDAN reports.

SAMPLE STUDENTS: for the demo the teacher can switch on a few clearly labelled sample students
(`sample: True`, shown with a "Sample" badge). They are NEVER mixed into the real counts silently.

FLOW: browser (student.js track) -> POST /api/activity -> record() -> Firestore "students"
      teacher dashboard -> GET /api/students (PIN) -> overview()
"""
from __future__ import annotations

import logging
import threading
import time
from collections import defaultdict, deque
from typing import Any

from .config import settings
from .storage import get_store

log = logging.getLogger("vidya.students")
COLLECTION = "students"
RECENT_KEEP = 8  # last N activities per student (enough for the dashboard, small document)

# Activity calls are cheap (no AI) → their own, looser limit so they never eat the AI limit.
_hits: dict[str, deque] = defaultdict(deque)
_lock = threading.Lock()
PER_MINUTE = 40


def allow(ip: str) -> bool:
    now = time.time()
    with _lock:
        w = _hits[ip]
        while w and now - w[0] > 60:
            w.popleft()
        if len(w) >= PER_MINUTE:
            return False
        w.append(now)
        return True


def record(sid: str, event: str, *, name: str = "", cls: int | None = None, topic_id: str = "",
           title: str = "", score: int = 0, total: int = 0) -> dict[str, Any]:
    """Add ONE activity to the student's record (creates it on first use)."""
    store = get_store()
    now = time.time()
    doc = store.get(COLLECTION, sid) or {
        "id": sid, "name": "", "cls": None, "first_seen": now, "created_at": now,
        "opens": 0, "quizzes": 0, "score": 0, "total": 0, "recent": [], "sample": False,
    }
    if name:
        doc["name"] = name.strip()[:40]
    if cls:
        doc["cls"] = cls
    if event == "open":
        doc["opens"] += 1
    elif event == "quiz" and total > 0:
        doc["quizzes"] += 1
        doc["score"] += max(0, min(score, total))
        doc["total"] += total
    if event in ("open", "quiz"):
        item = {"event": event, "title": title[:140], "topic_id": topic_id[:120], "at": now}
        if event == "quiz":
            item.update(score=score, total=total)
        doc["recent"] = ([item] + doc.get("recent", []))[:RECENT_KEEP]
    doc["last_seen"] = now
    doc["created_at"] = now  # "created_at" = last activity → newest students first in the list
    store.put(COLLECTION, sid, doc)
    return {"ok": True}


def _sample_students() -> list[dict[str, Any]]:
    """A few made-up students for the demo — always flagged sample=True (shown with a badge)."""
    now = time.time()
    day = 86400
    rows = [
        ("Aarav (sample)", 8, 6, 3, 14, 18, "Force and Pressure", 0.3),
        ("Priya (sample)", 10, 9, 4, 21, 24, "Chemical Reactions and Equations", 0.1),
        ("Rohan (sample)", 7, 3, 1, 2, 6, "Heat", 1.2),
        ("Sneha (sample)", 12, 5, 2, 11, 12, "Electromagnetic Induction", 2.5),
    ]
    out = []
    for i, (name, cls, opens, quizzes, score, total, last_title, days_ago) in enumerate(rows):
        t = now - days_ago * day
        out.append({
            "id": f"sample{i}", "name": name, "cls": cls, "opens": opens, "quizzes": quizzes,
            "score": score, "total": total, "first_seen": t - 5 * day, "last_seen": t, "created_at": t,
            "recent": [{"event": "quiz", "title": last_title, "score": score // max(quizzes, 1),
                        "total": total // max(quizzes, 1), "at": t}],
            "sample": True,
        })
    return out


def overview(include_sample: bool = False, limit: int = 200) -> dict[str, Any]:
    """Teacher view: list + totals. Also deletes records past the retention period."""
    store = get_store()
    cutoff = time.time() - settings.report_retention_days * 86400
    real = []
    for s in store.list(COLLECTION, limit=limit):
        if s.get("last_seen", time.time()) < cutoff:
            try:
                store.delete(COLLECTION, s["id"])
            except Exception as exc:  # noqa: BLE001 — cleanup must not break the dashboard
                log.warning("Could not delete old student record: %s", exc)
        else:
            real.append(s)
    students = real + (_sample_students() if include_sample else [])
    today = time.time() - 86400
    quizzes = sum(s.get("quizzes", 0) for s in students)
    total = sum(s.get("total", 0) for s in students)
    return {
        "students": students,
        "summary": {
            "students": len(students),
            "real_students": len(real),
            "active_today": sum(1 for s in students if s.get("last_seen", 0) >= today),
            "chapters_opened": sum(s.get("opens", 0) for s in students),
            "quizzes": quizzes,
            "avg_score_pct": round(100 * sum(s.get("score", 0) for s in students) / total) if total else None,
            "includes_sample": include_sample,
        },
    }
