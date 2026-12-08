"""
storage.py — saves lessons (cache) and NIDAN reports.

TWO BACKENDS, SAME METHODS:
- FileStore      -> JSON files in ./data (laptops, offline demo, tests)
- FirestoreStore -> Google Cloud Firestore (Cloud Run; survives restarts, GCP bonus)

WHY CACHE LESSONS: Gemini takes 20–60 s for a long video and costs money. Once a
video is analysed we keep the result, so the second open (e.g. on stage) is instant.

FLOW: lecture.py / nidan.py call get_store().get/put/list/delete.
"""

from __future__ import annotations

import json
import logging
import re
import threading
from functools import lru_cache
from pathlib import Path
from typing import Any, Protocol

from .config import settings

log = logging.getLogger("vidya.storage")

_SAFE_KEY = re.compile(r"[^A-Za-z0-9_.-]")


def safe_key(key: str) -> str:
    # Keys become file names / document ids, so strip anything like "../" (path traversal).
    return _SAFE_KEY.sub("_", key)[:150] or "_"


class Store(Protocol):
    def get(self, collection: str, key: str) -> dict[str, Any] | None: ...
    def put(self, collection: str, key: str, value: dict[str, Any]) -> None: ...
    def list(self, collection: str, limit: int = 50) -> list[dict[str, Any]]: ...
    def delete(self, collection: str, key: str) -> bool: ...


class FileStore:
    """One JSON file per record: data/<collection>/<key>.json"""

    def __init__(self, root: Path):
        self.root = root
        self._lock = threading.Lock()  # FastAPI runs requests in threads; avoid half-written files

    def _path(self, collection: str, key: str) -> Path:
        folder = self.root / safe_key(collection)
        folder.mkdir(parents=True, exist_ok=True)
        return folder / f"{safe_key(key)}.json"

    def get(self, collection, key):
        path = self._path(collection, key)
        if not path.exists():
            return None
        try:
            return json.loads(path.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError):
            return None

    def put(self, collection, key, value):
        path = self._path(collection, key)
        tmp = path.with_suffix(".tmp")
        with self._lock:
            # Write to a temp file then rename = the file is never half-written.
            tmp.write_text(json.dumps(value, ensure_ascii=False, indent=2), encoding="utf-8")
            tmp.replace(path)

    def list(self, collection, limit=50):
        folder = self.root / safe_key(collection)
        if not folder.exists():
            return []
        files = sorted(folder.glob("*.json"), key=lambda p: p.stat().st_mtime, reverse=True)[:limit]
        out = []
        for f in files:
            try:
                out.append(json.loads(f.read_text(encoding="utf-8")))
            except (OSError, json.JSONDecodeError):
                continue
        return out

    def delete(self, collection, key):
        path = self._path(collection, key)
        if path.exists():
            path.unlink()
            return True
        return False


class FirestoreStore:
    """Same API on Google Cloud Firestore (collection -> documents)."""

    def __init__(self, project: str | None, sa_info: dict | None = None):
        from google.cloud import firestore  # lazy import: only needed when Firestore is on

        self._fs = firestore
        if sa_info:
            # VERCEL: no Google identity there, so we log in with a service-account key that lives ONLY
            # in a Vercel environment variable (never in the code / GitHub). Role: Cloud Datastore User.
            from google.oauth2 import service_account

            creds = service_account.Credentials.from_service_account_info(sa_info)
            self.db = firestore.Client(project=project or sa_info.get("project_id"), credentials=creds)
        else:
            # CLOUD RUN: the service's own Google identity is used automatically (no key at all).
            self.db = firestore.Client(project=project or None)

    def get(self, collection, key):
        snap = self.db.collection(collection).document(safe_key(key)).get()
        return snap.to_dict() if snap.exists else None

    def put(self, collection, key, value):
        self.db.collection(collection).document(safe_key(key)).set(value)

    def list(self, collection, limit=50):
        query = (
            self.db.collection(collection)
            .order_by("created_at", direction=self._fs.Query.DESCENDING)
            .limit(limit)
        )
        return [doc.to_dict() for doc in query.stream()]

    def delete(self, collection, key):
        ref = self.db.collection(collection).document(safe_key(key))
        if ref.get().exists:
            ref.delete()
            return True
        return False


class SafeStore:
    """
    Firestore first, local files as a safety net — for EVERY call, not only at startup.
    WHY: a Firestore problem (wrong key, API off, network, quota) used to raise an error in the middle
    of a request → NIDAN returned nothing at all. Now the error is logged, remembered in `last_error`
    (shown in the teacher's 🩺 check), and the same call is done on the file store instead.
    """

    def __init__(self, primary: FirestoreStore, fallback: FileStore):
        self.primary, self.fallback = primary, fallback
        self.last_error: str | None = None
        self.ok_calls = 0

    def _run(self, name, *args):
        try:
            out = getattr(self.primary, name)(*args)
            self.ok_calls += 1
            self.last_error = None
            return out
        except Exception as exc:  # noqa: BLE001 — any Firestore failure → files, never a broken page
            self.last_error = f"{type(exc).__name__}: {str(exc)[:160]}"
            log.warning("Firestore %s failed (%s) — using local files", name, exc)
            return getattr(self.fallback, name)(*args)

    def get(self, collection, key):
        return self._run("get", collection, key)

    def put(self, collection, key, value):
        return self._run("put", collection, key, value)

    def list(self, collection, limit=50):
        return self._run("list", collection, limit)

    def delete(self, collection, key):
        return self._run("delete", collection, key)

    def check(self) -> dict:
        """Tiny real write + read (teacher 🩺 check) → proves Firestore really works with this key."""
        try:
            self.primary.put("_health", "ping", {"created_at": __import__("time").time()})
            ok = self.primary.get("_health", "ping") is not None
            self.last_error = None if ok else "read-back failed"
            return {"storage": "firestore" if ok else "file (firestore read failed)", "storage_error": self.last_error}
        except Exception as exc:  # noqa: BLE001
            self.last_error = f"{type(exc).__name__}: {str(exc)[:160]}"
            return {"storage": "file (firestore failed)", "storage_error": self.last_error}


@lru_cache(maxsize=1)
def get_store() -> Store:
    """Pick the backend once at startup. Firestore problems fall back to files (worst-case safety)."""
    sa_info = settings.firebase_service_account
    if settings.firestore_enabled or sa_info:
        try:
            store = SafeStore(FirestoreStore(settings.gcp_project, sa_info), FileStore(settings.data_dir))
            log.info("Using Firestore storage (files as safety net)")
            return store
        except Exception as exc:
            log.warning("Firestore unavailable (%s) — falling back to local files", exc)
    log.info("Using file storage at %s", settings.data_dir)
    return FileStore(settings.data_dir)
