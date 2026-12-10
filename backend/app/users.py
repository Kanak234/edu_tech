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


def firebase_project() -> str:
    """The Firebase project whose ID tokens we accept (token 'aud'). Same project as Firestore by default."""
    sa = settings.firebase_service_account or {}
    return settings.firebase_project_id or sa.get("project_id", "") or settings.gcp_project


def verify_token(id_token: str) -> dict[str, Any]:
    """Check the Firebase ID token's signature, expiry, issuer and audience with Google's public keys.
    Kept as its own function so tests can replace it (no internet in tests)."""
    project = firebase_project()
    if not project:
        raise LoginError("Login is not set up on the server (FIREBASE_PROJECT_ID missing).", status=503)
    try:
        from google.auth.transport import requests as g_requests
        from google.oauth2 import id_token as g_id_token

        return g_id_token.verify_firebase_token(id_token, g_requests.Request(), audience=project)
    except LoginError:
        raise
    except Exception as exc:  # expired / wrong project / tampered → refuse, never save
        log.warning("Login token rejected: %s", exc)
        raise LoginError("Login could not be verified. Please sign in again.", status=401) from exc


def login(id_token: str, sid: str = "") -> dict[str, Any]:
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
        "last_login": now,
        "logins": int(doc.get("logins", 0)) + 1,
    })
    if sid:
        doc["sid"] = sid  # links this account to the anonymous study activity of this browser
    store.put(COLLECTION, uid, doc)
    return {k: doc[k] for k in ("uid", "name", "email", "photo", "provider", "logins")}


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
    rows = [{k: u.get(k) for k in ("name", "email", "provider", "last_login", "logins")} for u in users]
    return {"total": len(users), "users": rows}
