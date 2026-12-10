"""
users.py — VIDYA login: who signed in (Google / email link via Firebase Authentication) and as what
role (student / teacher). Saved in Firestore collection "users" — this is what the judges see in the
Firebase console: every login lands DIRECTLY in the database.

WHY THE SERVER VERIFIES THE TOKEN: the browser could send any name/email. We only trust the
Firebase ID token, checked with Google's public keys (google-auth). If the token is fake, nothing
is saved. Browsers still have NO direct Firestore access (firestore.rules block them).

NO ROLES (10 Dec): there is no student/teacher role. Login only says WHO is using VIDYA. The class
dashboard (children's data) stays protected by the server's Teacher PIN — that is data privacy,
not a role system.

WHAT IS SAVED (data minimisation): uid, display name, email, photo URL, sign-in method,
the browser's random study id (to join login with study activity), first/last login, login count.
FLOW: LoginGate.jsx -> auth.js (Firebase) -> POST /api/login {id_token, sid} -> login() -> Firestore.
"""
from __future__ import annotations

import logging
import time
from typing import Any

from .config import settings
from .storage import get_store

log = logging.getLogger("vidya.users")
COLLECTION = "users"


class LoginError(Exception):
    def __init__(self, message: str, status: int = 400):
        super().__init__(message)
        self.status = status


# The VIDYA Firebase project (public id, not a secret). Accepted even when FIREBASE_PROJECT_ID is not set
# in Vercel — that missing setting is exactly what broke Google login on 10 Dec.
DEFAULT_FIREBASE_PROJECT = "vidya-nidan-40db4"


def firebase_projects() -> list[str]:
    """Firebase projects whose login tokens we accept (token 'aud'): FIREBASE_PROJECT_ID (comma-separated),
    the Firestore service account's project, GOOGLE_CLOUD_PROJECT, and the VIDYA default — no duplicates."""
    sa = settings.firebase_service_account or {}
    ids = [x.strip() for x in settings.firebase_project_id.split(",")] + [sa.get("project_id", ""), settings.gcp_project, DEFAULT_FIREBASE_PROJECT]
    return list(dict.fromkeys(x for x in ids if x))


def firebase_project() -> str:
    """First accepted project (shown in /api/health)."""
    return ",".join(firebase_projects())


def verify_token(id_token: str) -> dict[str, Any]:
    """Check the Firebase ID token's signature, expiry, issuer and audience with Google's public keys.
    Tries each accepted project (see firebase_projects). Only Google-signed tokens for OUR projects pass —
    a token from someone else's Firebase project is refused. Kept as its own function so tests can replace it."""
    try:
        from google.auth.transport import requests as g_requests
        from google.oauth2 import id_token as g_id_token
    except Exception as exc:  # google-auth not installed on the server
        raise LoginError("Login is not set up on the server (google-auth missing).", status=503) from exc
    last: Exception | None = None
    request = g_requests.Request()
    for project in firebase_projects():
        try:
            return g_id_token.verify_firebase_token(id_token, request, audience=project)
        except Exception as exc:  # wrong project / expired / tampered → try the next accepted project
            last = exc
    log.warning("Login token rejected: %s", last)
    raise LoginError("Login could not be verified. Please sign in again.", status=401) from last


def login(id_token: str, sid: str = "", role: str = "student") -> dict[str, Any]:
    """Verify the token, then create/update users/{uid}. Returns the small profile the UI shows."""
    claims = verify_token(id_token)
    uid = str(claims.get("user_id") or claims.get("sub") or "")
    if not uid:
        raise LoginError("Login token has no user id.", status=401)
    provider = (claims.get("firebase") or {}).get("sign_in_provider", "unknown")
    now = time.time()
    store = get_store()
    doc = store.get(COLLECTION, uid) or {"uid": uid, "first_login": now, "created_at": now, "logins": 0}
    doc.update({
        "name": str(claims.get("name") or "")[:80],
        "email": str(claims.get("email") or "")[:120],
        "photo": str(claims.get("picture") or "")[:300],
        "provider": provider,            # "google.com" or "emailLink"/"password"
        "role": role,                    # student | teacher (RBAC; teachers also go to the teacher database)
        "last_login": now,
        "logins": int(doc.get("logins", 0)) + 1,
    })
    if sid:
        doc["sid"] = sid  # links this account to the anonymous study activity of this browser
    store.put(COLLECTION, uid, doc)
    out = {k: doc[k] for k in ("uid", "name", "email", "photo", "provider", "logins", "role")}
    if role == "teacher":
        from . import accounts
        out["token"] = accounts.google_teacher(doc["email"], doc["name"])  # teacher pages without a PIN
    return out


def accounts_by_sid() -> dict[str, dict[str, Any]]:
    """sid -> {name, email} so the teacher's student table can show WHO (logged-in students)."""
    out = {}
    for u in get_store().list(COLLECTION, limit=500):
        if u.get("sid"):
            out[u["sid"]] = {"account_name": u.get("name", ""), "email": u.get("email", "")}
    return out


def overview(limit: int = 200) -> dict[str, Any]:
    """Teacher dashboard: who has logged in (PIN-protected route) — latest first."""
    users = get_store().list(COLLECTION, limit=limit)
    users.sort(key=lambda u: u.get("last_login", 0), reverse=True)
    rows = [{k: u.get(k) for k in ("name", "email", "provider", "role", "last_login", "logins")} for u in users]
    return {"total": len(users), "users": rows}
