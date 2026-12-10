"""
accounts.py — VIDYA's OWN teacher accounts (the "teacher database"), with no Firebase Auth needed.

WHY: Google sign-in through Firebase needs a one-time console switch (and the API route needs billing).
So teachers get a plain, reliable login that lives in OUR Firestore: email + password.
  - Collection "teacher_accounts" (doc id = email): name, email, school, password hash, dates, login count.
  - Passwords are NEVER stored: only a PBKDF2-SHA256 hash with a random salt (200,000 rounds).
  - After login the server gives a signed TOKEN ("vt1.<payload>.<signature>", valid 7 days). Teacher APIs
    accept this token (Authorization: Bearer …) or the old Teacher PIN — see main._check_teacher_pin.

RBAC (role-based access):
  - teacher  = signed in with a teacher account (or Google as teacher) → class dashboard, NIDAN, class list.
  - student  = studies; the teacher pages are hidden and the teacher APIs refuse the student.
  - guest    = "Bina account ke shuru karo": every page works; class data still needs the Teacher PIN.
Sign-up is open (demo choice, same as before). Add-on for a real school: only the admin adds teachers.

FLOW: LoginGate.jsx → POST /api/teacher/signup | /api/teacher/login → token → api.js sends it →
      main._check_teacher_pin → verify_token() → teacher pages load without a PIN.
"""
from __future__ import annotations

import base64
import hashlib
import hmac
import json
import logging
import os
import secrets
import time
from typing import Any

from .config import settings
from .storage import get_store

log = logging.getLogger("vidya.accounts")
TEACHERS = "teacher_accounts"
TOKEN_DAYS = 7
ROUNDS = 200_000


class AccountError(Exception):
    def __init__(self, message: str, status: int = 400):
        super().__init__(message)
        self.status = status


def _secret() -> bytes:
    """Key that signs tokens. Must be the SAME on every server instance (Vercel runs many), so it comes
    from settings: APP_SECRET, else derived from TEACHER_PIN / the Firestore key. Last resort: per-process."""
    raw = os.getenv("APP_SECRET", "").strip() or settings.teacher_pin or (settings.firebase_service_account or {}).get("private_key_id", "")
    if not raw:
        raw = _secret.__dict__.setdefault("fallback", secrets.token_hex(32))
    return hashlib.sha256(("vidya-token|" + raw).encode()).digest()


def _b64(b: bytes) -> str:
    return base64.urlsafe_b64encode(b).decode().rstrip("=")


def _unb64(s: str) -> bytes:
    return base64.urlsafe_b64decode(s + "=" * (-len(s) % 4))


def make_token(email: str, role: str = "teacher") -> str:
    payload = _b64(json.dumps({"e": email, "r": role, "x": int(time.time()) + TOKEN_DAYS * 86400}).encode())
    sig = _b64(hmac.new(_secret(), payload.encode(), hashlib.sha256).digest())
    return f"vt1.{payload}.{sig}"


def verify_token(token: str) -> dict[str, Any] | None:
    """Return {"e": email, "r": role} for a valid, unexpired token signed by us, else None."""
    try:
        ver, payload, sig = (token or "").split(".")
        if ver != "vt1":
            return None
        good = _b64(hmac.new(_secret(), payload.encode(), hashlib.sha256).digest())
        if not hmac.compare_digest(good, sig):
            return None
        data = json.loads(_unb64(payload))
        return data if data.get("x", 0) > time.time() else None
    except Exception:  # noqa: BLE001 — any malformed token is simply "not logged in"
        return None


def is_teacher_token(token: str) -> bool:
    data = verify_token(token)
    if not data or data.get("r") != "teacher":
        return False
    return get_store().get(TEACHERS, data["e"]) is not None  # deleted accounts lose access at once


def _hash(password: str, salt: bytes) -> str:
    return _b64(hashlib.pbkdf2_hmac("sha256", password.encode(), salt, ROUNDS))


def _public(doc: dict[str, Any]) -> dict[str, Any]:
    return {k: doc.get(k) for k in ("name", "email", "school", "provider", "created_at", "last_login", "logins")}


def signup(name: str, email: str, password: str, school: str = "") -> dict[str, Any]:
    email = email.strip().lower()
    store = get_store()
    if store.get(TEACHERS, email):
        raise AccountError("Is email se teacher account pehle se hai — Login karo.", status=409)
    salt = secrets.token_bytes(16)
    now = time.time()
    doc = {"id": email, "email": email, "name": name.strip(), "school": school.strip(), "provider": "password",
           "salt": _b64(salt), "hash": _hash(password, salt), "created_at": now, "last_login": now, "logins": 1}
    store.put(TEACHERS, email, doc)
    return {**_public(doc), "role": "teacher", "token": make_token(email)}


def login(email: str, password: str) -> dict[str, Any]:
    email = email.strip().lower()
    store = get_store()
    doc = store.get(TEACHERS, email)
    # same message for "no account" and "wrong password" → nobody can test which emails exist
    if not doc or not doc.get("hash") or not hmac.compare_digest(_hash(password, _unb64(doc["salt"])), doc["hash"]):
        raise AccountError("Email ya password galat hai.", status=401)
    doc["last_login"] = time.time()
    doc["logins"] = int(doc.get("logins", 0)) + 1
    store.put(TEACHERS, email, doc)
    return {**_public(doc), "role": "teacher", "token": make_token(email)}


def google_teacher(email: str, name: str) -> str:
    """A Google sign-in as teacher also lands in the teacher database; returns our token."""
    email = (email or "").strip().lower()
    if not email:
        raise AccountError("Google account has no email.", status=400)
    store = get_store()
    now = time.time()
    doc = store.get(TEACHERS, email) or {"id": email, "email": email, "name": name, "school": "", "provider": "google", "created_at": now, "logins": 0}
    doc.update(last_login=now, logins=int(doc.get("logins", 0)) + 1)
    doc.setdefault("name", name)
    store.put(TEACHERS, email, doc)
    return make_token(email)


def list_teachers() -> list[dict[str, Any]]:
    rows = [_public(d) for d in get_store().list(TEACHERS, limit=300)]
    rows.sort(key=lambda r: r.get("last_login") or 0, reverse=True)
    return rows


def delete_teacher(email: str) -> bool:
    return get_store().delete(TEACHERS, email.strip().lower())
