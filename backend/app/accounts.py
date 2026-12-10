"""
accounts.py — VIDYA's OWN accounts (no Firebase Auth needed): ADMIN, TEACHER and STUDENT.

COLLECTIONS (Firestore):
  admin_accounts   — exactly 4 admins: kanak, rahul, kaushal, ankit. NO API can create an admin.
                     First login uses the default password and MUST change it before anything else
                     (the code is public on GitHub, so a known default must never stay valid).
  teacher_accounts — teachers register with name, email, school, password.
  student_accounts — students register with name, username, class, roll no, password.
Passwords are NEVER stored: only PBKDF2-SHA256 (200,000 rounds) with a random salt per account.

TOKENS: after login the server returns "vt1.<payload>.<signature>" (HMAC-SHA256, 7 days).
  payload = {e: account id, r: role}. The server re-checks the account on every request, so a
  disabled / deleted account loses access at once.

RBAC:
  admin   → everything: Admin page (all teachers + students, disable / enable / delete / reset password,
            counts, the audit log file) + every teacher page.
  teacher → class dashboard, NIDAN, class list, parents.
  student → study pages only; teacher/admin APIs refuse the student.
  guest   → "Bina account ke shuru karo": every page; class data needs the Teacher PIN.
Every sign-up, login (also failed), password change and admin action goes to the audit log (audit.py).
FLOW: LoginGate.jsx / AdminPage.jsx → /api/{teacher|student|admin}/… → here → Firestore + audit_log.
"""
from __future__ import annotations

import base64
import hashlib
import hmac
import json
import logging
import os
import re
import secrets
import time
from typing import Any

from . import audit
from .config import settings
from .storage import get_store

log = logging.getLogger("vidya.accounts")
COLL = {"admin": "admin_accounts", "teacher": "teacher_accounts", "student": "student_accounts"}
TEACHERS = COLL["teacher"]
TOKEN_DAYS = 7
ROUNDS = 200_000

# The ONLY admins. Adding one = a code change reviewed by the team, never an API call.
ADMINS = {"kanak": "Kanak Prabhakar", "rahul": "Rahul", "kaushal": "Kaushal", "ankit": "Ankit Yadav"}
DEFAULT_ADMIN_PASSWORD = "admin@123"  # first login only — must be changed immediately (must_change)
USERNAME_RE = re.compile(r"^[a-z0-9._@-]{3,40}$")


class AccountError(Exception):
    def __init__(self, message: str, status: int = 400):
        super().__init__(message)
        self.status = status


# ---------------------------------------------------------------- tokens
def _secret() -> bytes:
    """Same key on every server instance: APP_SECRET, else derived from TEACHER_PIN / the Firestore key."""
    raw = os.getenv("APP_SECRET", "").strip() or settings.teacher_pin or (settings.firebase_service_account or {}).get("private_key_id", "")
    if not raw:
        raw = _secret.__dict__.setdefault("fallback", secrets.token_hex(32))
    return hashlib.sha256(("vidya-token|" + raw).encode()).digest()


def _b64(b: bytes) -> str:
    return base64.urlsafe_b64encode(b).decode().rstrip("=")


def _unb64(s: str) -> bytes:
    return base64.urlsafe_b64decode(s + "=" * (-len(s) % 4))


def make_token(ident: str, role: str = "teacher") -> str:
    payload = _b64(json.dumps({"e": ident, "r": role, "x": int(time.time()) + TOKEN_DAYS * 86400}).encode())
    sig = _b64(hmac.new(_secret(), payload.encode(), hashlib.sha256).digest())
    return f"vt1.{payload}.{sig}"


def verify_token(token: str) -> dict[str, Any] | None:
    try:
        ver, payload, sig = (token or "").split(".")
        if ver != "vt1":
            return None
        good = _b64(hmac.new(_secret(), payload.encode(), hashlib.sha256).digest())
        if not hmac.compare_digest(good, sig):
            return None
        data = json.loads(_unb64(payload))
        return data if data.get("x", 0) > time.time() else None
    except Exception:  # noqa: BLE001
        return None


def account_for_token(token: str) -> tuple[str, dict[str, Any]] | None:
    """(role, account) for a valid token of an ACTIVE account, else None."""
    data = verify_token(token)
    if not data or data.get("r") not in COLL:
        return None
    doc = get_store().get(COLL[data["r"]], data["e"])
    if not doc or doc.get("status", "active") != "active":
        return None
    return data["r"], doc


def is_teacher_token(token: str) -> bool:
    """Teacher pages: a teacher, or an admin who has already set their own password."""
    got = account_for_token(token)
    if not got:
        return False
    role, doc = got
    return role in ("teacher", "admin") and not doc.get("must_change")


def is_admin_token(token: str, allow_pending: bool = False) -> dict[str, Any] | None:
    got = account_for_token(token)
    if not got or got[0] != "admin":
        return None
    if got[1].get("must_change") and not allow_pending:
        return None
    return got[1]


# ---------------------------------------------------------------- passwords
def _hash(password: str, salt: bytes) -> str:
    return _b64(hashlib.pbkdf2_hmac("sha256", password.encode(), salt, ROUNDS))


def _set_password(doc: dict[str, Any], password: str) -> None:
    salt = secrets.token_bytes(16)
    doc["salt"], doc["hash"] = _b64(salt), _hash(password, salt)


def _check(doc: dict[str, Any] | None, password: str) -> bool:
    return bool(doc and doc.get("hash") and hmac.compare_digest(_hash(password, _unb64(doc["salt"])), doc["hash"]))


PUBLIC = ("id", "name", "email", "username", "school", "cls", "roll", "provider", "status", "created_at", "last_login", "logins")


def _public(doc: dict[str, Any]) -> dict[str, Any]:
    return {k: doc.get(k) for k in PUBLIC if k in doc}


# ---------------------------------------------------------------- sign up / login
def signup(name: str, email: str, password: str, school: str = "", ip: str | None = None) -> dict[str, Any]:
    """Teacher registration (id = email)."""
    email = email.strip().lower()
    store = get_store()
    if store.get(TEACHERS, email):
        raise AccountError("Is email se teacher account pehle se hai — Login karo.", status=409)
    now = time.time()
    doc = {"id": email, "email": email, "name": name.strip(), "school": school.strip(), "provider": "password",
           "status": "active", "created_at": now, "last_login": now, "logins": 1}
    _set_password(doc, password)
    store.put(TEACHERS, email, doc)
    audit.log_event("signup", email, "teacher", email, f"school={doc['school']}", ip)
    return {**_public(doc), "role": "teacher", "token": make_token(email, "teacher")}


def student_signup(name: str, username: str, password: str, cls: int, roll: str = "", school: str = "", ip: str | None = None) -> dict[str, Any]:
    """Student registration (id = username, lower-case)."""
    username = username.strip().lower()
    if not USERNAME_RE.match(username):
        raise AccountError("Username 3–40 akshar: a-z, 0-9, . _ - @ (space nahi).", status=422)
    store = get_store()
    if store.get(COLL["student"], username):
        raise AccountError("Ye username pehle se liya hua hai — doosra chuno ya Login karo.", status=409)
    now = time.time()
    doc = {"id": username, "username": username, "name": name.strip(), "cls": int(cls), "roll": roll.strip(),
           "school": school.strip(), "provider": "password", "status": "active", "created_at": now, "last_login": now, "logins": 1}
    _set_password(doc, password)
    store.put(COLL["student"], username, doc)
    audit.log_event("signup", username, "student", username, f"class={cls}", ip)
    return {**_public(doc), "role": "student", "token": make_token(username, "student")}


def _login(role: str, ident: str, password: str, ip: str | None) -> dict[str, Any]:
    ident = ident.strip().lower()
    store = get_store()
    doc = store.get(COLL[role], ident)
    if role == "admin" and doc is None and ident in ADMINS:
        doc = _seed_admin(ident)
    # same message for "no account" and "wrong password" → nobody can test which accounts exist
    if not _check(doc, password):
        audit.log_event("login_failed", ident, role, ident, "", ip)
        raise AccountError("Username/email ya password galat hai.", status=401)
    if doc.get("status", "active") != "active":
        audit.log_event("login_blocked", ident, role, ident, "account disabled", ip)
        raise AccountError("Ye account admin ne band kiya hai. Admin se baat karo.", status=403)
    doc["last_login"] = time.time()
    doc["logins"] = int(doc.get("logins", 0)) + 1
    store.put(COLL[role], ident, doc)
    audit.log_event("login", ident, role, ident, "", ip)
    # must_change: first admin login OR a temporary password set by an admin → app shows only "naya password banao"
    return {**_public(doc), "role": role, "token": make_token(ident, role), "must_change": bool(doc.get("must_change"))}


def login(email: str, password: str, ip: str | None = None) -> dict[str, Any]:
    return _login("teacher", email, password, ip)


def student_login(username: str, password: str, ip: str | None = None) -> dict[str, Any]:
    return _login("student", username, password, ip)


def admin_login(username: str, password: str, ip: str | None = None) -> dict[str, Any]:
    if username.strip().lower() not in ADMINS:
        audit.log_event("login_failed", username.strip().lower()[:40], "admin", "", "not an admin", ip)
        raise AccountError("Username/email ya password galat hai.", status=401)
    return _login("admin", username, password, ip)


def change_password(token: str, old: str, new: str, ip: str | None = None) -> dict[str, Any]:
    """Any logged-in account changes its OWN password (admins: also the forced first change)."""
    got = account_for_token(token)
    if not got:
        raise AccountError("Dobara login karo.", status=401)
    role, doc = got
    if not _check(doc, old):
        audit.log_event("password_change_failed", doc["id"], role, doc["id"], "wrong old password", ip)
        raise AccountError("Purana password galat hai.", status=401)
    if (role == "admin" and new == DEFAULT_ADMIN_PASSWORD) or new == old:
        raise AccountError("Naya password purane / default password se alag hona chahiye.", status=422)
    _set_password(doc, new)
    doc.pop("must_change", None)
    get_store().put(COLL[role], doc["id"], doc)
    audit.log_event("password_changed", doc["id"], role, doc["id"], "", ip)
    return {"ok": True, "role": role}


def google_teacher(email: str, name: str) -> str:
    """A Google sign-in as teacher also lands in the teacher database; returns our token."""
    email = (email or "").strip().lower()
    if not email:
        raise AccountError("Google account has no email.", status=400)
    store = get_store()
    now = time.time()
    doc = store.get(TEACHERS, email) or {"id": email, "email": email, "name": name, "school": "", "provider": "google",
                                         "status": "active", "created_at": now, "logins": 0}
    if doc.get("status", "active") != "active":
        raise AccountError("Ye account admin ne band kiya hai.", status=403)
    doc.update(last_login=now, logins=int(doc.get("logins", 0)) + 1)
    store.put(TEACHERS, email, doc)
    audit.log_event("login", email, "teacher", email, "google")
    return make_token(email, "teacher")


# ---------------------------------------------------------------- admin control
def _seed_admin(ident: str) -> dict[str, Any]:
    """Create one of the 4 fixed admins with the default password; a new password is forced on first login."""
    doc = {"id": ident, "username": ident, "name": ADMINS[ident], "status": "active", "must_change": True,
           "created_at": time.time(), "logins": 0, "provider": "password"}
    _set_password(doc, DEFAULT_ADMIN_PASSWORD)
    get_store().put(COLL["admin"], ident, doc)
    return doc


def list_accounts(role: str) -> list[dict[str, Any]]:
    if role == "admin":  # always show all 4 (the ones who never logged in show "password badalna baaki")
        for ident in ADMINS:
            if not get_store().get(COLL["admin"], ident):
                _seed_admin(ident)
    rows = [_public(d) | {"must_change": bool(d.get("must_change"))} for d in get_store().list(COLL[role], limit=1000)]
    rows.sort(key=lambda r: r.get("last_login") or r.get("created_at") or 0, reverse=True)
    return rows


def list_teachers() -> list[dict[str, Any]]:
    return list_accounts("teacher")


def set_status(role: str, ident: str, status: str, by: str, ip: str | None = None) -> dict[str, Any]:
    if role == "admin":
        raise AccountError("Admins ko band nahi kiya ja sakta.", status=403)
    store = get_store()
    doc = store.get(COLL[role], ident.strip().lower())
    if not doc:
        raise AccountError("Account nahi mila.", status=404)
    doc["status"] = status
    store.put(COLL[role], doc["id"], doc)
    audit.log_event("disable" if status == "disabled" else "enable", by, "admin", f"{role}:{doc['id']}", "", ip)
    return _public(doc)


def reset_password(role: str, ident: str, new: str, by: str, ip: str | None = None) -> dict[str, Any]:
    """Admin sets a TEMPORARY password (forgot-password help). The owner must change it on next login.
    Works for students, teachers AND another admin (4 admins recover each other). Own password → "Mera password"."""
    ident = ident.strip().lower()
    if role == "admin" and ident == by:
        raise AccountError("Apna password 'Mera password' tab se badlo.", status=403)
    store = get_store()
    doc = store.get(COLL[role], ident) or (_seed_admin(ident) if role == "admin" and ident in ADMINS else None)
    if not doc:
        raise AccountError("Account nahi mila.", status=404)
    _set_password(doc, new)
    doc["must_change"] = True          # temp password → owner sets their own on next login
    store.put(COLL[role], doc["id"], doc)
    store.delete(RESETS, f"{role}:{doc['id']}")   # the forgot-password request (if any) is now handled
    audit.log_event("password_reset", by, "admin", f"{role}:{doc['id']}", "", ip)
    return {"ok": True}


# ---------------------------------------------------------------- forgot password
# No email/SMS server needed: the user asks → a request appears on the Admin page → an admin sets a
# temporary password and tells the person (call / in class) → the person must change it at login.
RESETS = "reset_requests"


def forgot_password(role: str, ident: str, note: str = "", ip: str | None = None) -> dict[str, Any]:
    """Always the SAME answer, whether the account exists or not (nobody can test which accounts exist)."""
    ident = ident.strip().lower()[:120]
    store = get_store()
    doc = store.get(COLL[role], ident) if role in COLL else None
    if doc:
        store.put(RESETS, f"{role}:{ident}", {"id": f"{role}:{ident}", "role": role, "account": ident,
                                               "name": doc.get("name", ""), "note": note.strip()[:120], "at": time.time()})
    audit.log_event("password_forgot", ident, role, ident, "request" if doc else "unknown account", ip)
    return {"ok": True, "message": "Request admin tak pahunch gayi. Admin aapko ek naya temporary password batayega — "
                                   "us se login karke apna naya password banana hoga."}


def reset_requests() -> list[dict[str, Any]]:
    rows = get_store().list(RESETS, limit=500)
    return sorted(rows, key=lambda r: r.get("at", 0), reverse=True)


def dismiss_request(req_id: str, by: str, ip: str | None = None) -> bool:
    ok = get_store().delete(RESETS, req_id)
    if ok:
        audit.log_event("reset_request_dismissed", by, "admin", req_id, "", ip)
    return ok


def delete_account(role: str, ident: str, by: str, by_role: str = "admin", ip: str | None = None) -> bool:
    if role == "admin":
        raise AccountError("Admin account delete nahi ho sakta.", status=403)
    ok = get_store().delete(COLL[role], ident.strip().lower())
    if ok:
        audit.log_event("delete", by, by_role, f"{role}:{ident.strip().lower()}", "", ip)
    return ok


def delete_teacher(email: str) -> bool:
    return delete_account("teacher", email, by="teacher-dashboard", by_role="teacher")
