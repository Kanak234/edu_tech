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


PASS_PCT = 60       # below this a student "needs help"
STRONG_PCT = 85     # at or above this a student is "excellent"


def _enrich(st: dict[str, Any], accounts: dict[str, dict[str, Any]]) -> dict[str, Any]:
    """Teacher view of ONE student: accuracy %, status, weak chapters, and the login account (if any).
    WHY: the teacher must see at a glance WHO needs help and IN WHAT — not just raw counts."""
    st = dict(st)
    pct = round(100 * st.get("score", 0) / st["total"]) if st.get("total") else None
    st["pct"] = pct
    st["status"] = ("not_started" if pct is None else "needs_help" if pct < PASS_PCT
                    else "excellent" if pct >= STRONG_PCT else "on_track")
    # Weak chapters = quizzes in the recent list scored below PASS_PCT (newest first, unique titles).
    weak, seen = [], set()
    for it in st.get("recent", []):
        if it.get("event") == "quiz" and it.get("total") and 100 * it.get("score", 0) / it["total"] < PASS_PCT:
            if it.get("title") and it["title"] not in seen:
                seen.add(it["title"])
                weak.append(it["title"])
    st["weak"] = weak[:3]
    st.update(accounts.get(st.get("id", ""), {}))  # name/email of the Google account, if logged in
    return st


SAMPLE_WEAK = ["Fractions", "Acids, Bases and Salts", "Motion", "Current Electricity"]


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
                        "total": total // max(quizzes, 1), "at": t},
                       {"event": "quiz", "title": SAMPLE_WEAK[i], "score": 1 if i != 1 else 5,
                        "total": 6, "at": t - day},
                       {"event": "open", "title": SAMPLE_WEAK[i], "at": t - 2 * day}],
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
    try:
        from .users import accounts_by_sid
        accounts = accounts_by_sid()
    except Exception as exc:  # noqa: BLE001 — the table must load even if the users list fails
        log.warning("Could not read login accounts: %s", exc)
        accounts = {}
    students = [_enrich(s, accounts) for s in real + (_sample_students() if include_sample else [])]
    # Weakest first: the teacher's eye goes to who needs help (not started at the end).
    students.sort(key=lambda s: (s["pct"] is None, s["pct"] if s["pct"] is not None else 0))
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
            "needs_help": sum(1 for s in students if s["status"] == "needs_help"),
            "excellent": sum(1 for s in students if s["status"] == "excellent"),
            "classes": sorted({s["cls"] for s in students if s.get("cls")}),
        },
    }
