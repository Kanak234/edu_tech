"""
roster.py — "Class manage karo": the teacher's own class list + the teacher list.

STUDENTS ("roster" collection): name, class, roll no, village, parent name, parent mobile and how the
parent likes to be reached (SMS / call / WhatsApp).
WHY SMS + CALL, NOT ONLY WHATSAPP: many parents in villages use a basic phone or no WhatsApp. SMS
and a phone call work on every phone. The browser opens the teacher's OWN phone apps (sms:, tel:,
wa.me) — VIDYA sends nothing itself, so there is no SMS cost and no message gateway to trust.

TEACHERS ("teachers" collection, doc id = email): who may sign in as teacher when strict mode
(STRICT_TEACHERS=1) is on — see users.teacher_allowed(). A teacher adds a new teacher here.

LINK TO PERFORMANCE: a roster student is matched to the app's activity records (students.py) by
name + class (case-insensitive), so the teacher sees accuracy next to the parent's number.

PRIVACY: parent numbers are personal data → only teacher APIs (RBAC) read them; never sent to AI.
FLOW: ClassManager.jsx → /api/roster, /api/teachers (teacher-only) → here → Firestore.
"""
from __future__ import annotations

import re
import time
import uuid
from typing import Any

from .storage import get_store

ROSTER = "roster"
TEACHERS = "teachers"


def clean_phone(p: str) -> str:
    """Keep the last 10 digits of an Indian mobile ("+91 98765 43210" -> "9876543210")."""
    digits = re.sub(r"\D", "", p or "")
    return digits[-10:] if len(digits) >= 10 else ""


def add_student(data: dict[str, Any], added_by: str = "") -> dict[str, Any]:
    now = time.time()
    doc = {
        "id": uuid.uuid4().hex[:12], "name": data["name"].strip(), "cls": int(data["cls"]),
        "roll": data.get("roll", "").strip(), "village": data.get("village", "").strip(),
        "parent_name": data.get("parent_name", "").strip(), "parent_phone": clean_phone(data.get("parent_phone", "")),
        "contact": data.get("contact", "sms"), "added_by": added_by, "created_at": now,
    }
    get_store().put(ROSTER, doc["id"], doc)
    return doc


def _key(name: str, cls: Any) -> str:
    return f"{(name or '').strip().lower()}|{cls}"


def list_students() -> list[dict[str, Any]]:
    """Class list with each student's performance attached (if the student used the app)."""
    from . import students as activity  # lazy: avoid import cycle

    perf = {}
    for st in activity.overview(include_sample=False).get("students", []):
        if st.get("name"):
            perf[_key(st["name"], st.get("cls"))] = {k: st.get(k) for k in ("pct", "status", "quizzes", "opens", "weak")}
    rows = get_store().list(ROSTER, limit=500)
    for r in rows:
        r["performance"] = perf.get(_key(r["name"], r["cls"]))
    rows.sort(key=lambda r: (r.get("cls", 0), (r.get("roll") or "").zfill(4), r.get("name", "").lower()))
    return rows


def delete_student(sid: str) -> bool:
    return get_store().delete(ROSTER, sid)


def add_teacher(email: str, name: str = "", added_by: str = "") -> dict[str, Any]:
    email = email.strip().lower()
    doc = {"id": email, "email": email, "name": name.strip(), "added_by": added_by, "created_at": time.time()}
    get_store().put(TEACHERS, email, doc)
    return doc


def list_teachers() -> list[dict[str, Any]]:
    return get_store().list(TEACHERS, limit=200)


def delete_teacher(email: str) -> bool:
    return get_store().delete(TEACHERS, email.strip().lower())
