"""
api/index.py — entry point for deploying VIDYA on VERCEL (testing only).

WHY: Vercel runs Python as serverless functions from the /api folder. This file just
imports the same FastAPI app from backend/app, so there is ONE codebase for Cloud Run
and Vercel. Vercel serves the built React app (frontend/dist) as static files itself.

LIMITS ON VERCEL (fine for testing, not for the final demo):
- Disk is temporary (/tmp) UNLESS FIREBASE_SERVICE_ACCOUNT is set → then Firestore keeps packs + NIDAN reports
  (scripts/firebase_setup.sh makes the key).
- Each request has a time limit (maxDuration in vercel.json); very long videos may time out.
FLOW: browser -> /api/... -> (vercel.json rewrite) -> this file -> backend/app/main.py
"""
import os
import sys
from pathlib import Path

# Only /tmp is writable on Vercel — must be set BEFORE the app reads its settings.
os.environ.setdefault("DATA_DIR", "/tmp/vidya-data")
os.environ.setdefault("STATIC_DIR", "/tmp/no-static")  # Vercel serves the frontend, not FastAPI

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "backend"))

from app.main import app  # noqa: E402,F401  (Vercel looks for a variable named `app`)
