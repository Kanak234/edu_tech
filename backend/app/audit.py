"""
audit.py — the LOG FILE of VIDYA: every important event is written to Firestore collection "audit_log"
(and to the server log). Admins see it in the Admin page and download it as a CSV file.

WHAT IS LOGGED: sign-ups, logins (success AND failure), admin actions (disable / enable / delete / reset
password), password changes, NIDAN reports created / deleted, class-list changes.
WHAT IS NEVER LOGGED: passwords, tokens, parents' phone numbers, worksheet photos.
Each entry: time, event, who did it (actor + role), target, short detail, and a SHORT hash of the IP
(enough to spot one machine guessing passwords; the real IP is not stored).
FLOW: accounts.py / main.py call audit.log(...) → store "audit_log" → GET /api/admin/logs(.csv).
"""
from __future__ import annotations

import csv
import hashlib
import io
import logging
import secrets
import time
from typing import Any

from .storage import get_store

log = logging.getLogger("vidya.audit")
COLLECTION = "audit_log"


def ip_tag(ip: str | None) -> str:
    return hashlib.sha256(("vidya-ip|" + (ip or "")).encode()).hexdigest()[:10] if ip else ""


def log_event(event: str, actor: str = "", role: str = "", target: str = "", detail: str = "", ip: str | None = None) -> None:
    """Never raises: a logging problem must not break a login or a save."""
    now = time.time()
    entry = {"at": now, "event": event, "actor": actor[:120], "role": role, "target": target[:120],
             "detail": detail[:300], "ip": ip_tag(ip)}
    log.info("AUDIT %s actor=%s role=%s target=%s %s", event, actor, role, target, detail)
    try:
        get_store().put(COLLECTION, f"{int(now * 1000)}-{secrets.token_hex(3)}", entry)
    except Exception as exc:  # noqa: BLE001
        log.warning("audit write failed: %s", exc)


def recent(limit: int = 500, event: str = "") -> list[dict[str, Any]]:
    rows = get_store().list(COLLECTION, limit=2000)
    if event:
        rows = [r for r in rows if r.get("event", "").startswith(event)]
    rows.sort(key=lambda r: r.get("at", 0), reverse=True)
    return rows[:limit]


def to_csv(rows: list[dict[str, Any]]) -> str:
    buf = io.StringIO()
    w = csv.writer(buf)
    w.writerow(["time (IST)", "event", "actor", "role", "target", "detail", "ip_tag"])
    for r in rows:
        t = time.strftime("%Y-%m-%d %H:%M:%S", time.gmtime(r.get("at", 0) + 19800))  # UTC → IST
        w.writerow([t, r.get("event", ""), r.get("actor", ""), r.get("role", ""), r.get("target", ""), r.get("detail", ""), r.get("ip", "")])
    return buf.getvalue()
