"""
config.py — every setting the backend needs, read ONCE from environment variables.

WHY: Cloud Run (and our laptops) pass secrets/settings through env vars. Keeping
them in one place means no other file ever touches os.environ directly, so it is
easy to see what the app needs to run and nothing secret is hard-coded.

FLOW: `settings` (bottom of file) is imported by gemini.py, storage.py and main.py.
"""

from __future__ import annotations

import os
from dataclasses import dataclass, field
from pathlib import Path


def _load_dotenv() -> None:
    """
    Read backend/.env (KEY=value lines) into the environment for local runs, so teammates
    can keep their Gemini key in a file instead of typing it every time. Real environment
    variables (e.g. on Cloud Run) always win. No extra library needed.
    """
    env_file = Path(__file__).resolve().parents[1] / ".env"
    if not env_file.exists():
        return
    for line in env_file.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        os.environ.setdefault(key.strip(), value.strip().strip('"').strip("'"))


_load_dotenv()


def _flag(name: str, default: bool = False) -> bool:
    # Helper: turns "1/true/yes/on" (any case) into True — env vars are always strings.
    value = os.getenv(name)
    if value is None:
        return default
    return value.strip().lower() in {"1", "true", "yes", "on"}


@dataclass(frozen=True)
class Settings:
    # --- Gemini access -------------------------------------------------------
    # Option A (simple, laptops): a Gemini API key from Google AI Studio.
    gemini_api_key: str = field(default_factory=lambda: os.getenv("GEMINI_API_KEY", "").strip())
    # Option B (Google Cloud bonus marks): Vertex AI using the Cloud Run service account.
    use_vertex: bool = field(default_factory=lambda: _flag("USE_VERTEX_AI"))
    gcp_project: str = field(default_factory=lambda: os.getenv("GOOGLE_CLOUD_PROJECT", "").strip())
    # Firebase Authentication project (whose login tokens we accept). Empty = the Firestore
    # service account's project, then GOOGLE_CLOUD_PROJECT. See users.py.
    firebase_project_id: str = field(default_factory=lambda: os.getenv("FIREBASE_PROJECT_ID", "").strip())
    gcp_location: str = field(default_factory=lambda: os.getenv("GOOGLE_CLOUD_LOCATION", "us-central1").strip())
    # Model name is configurable because Google renames/upgrades models often —
    # if a model is retired we change one env var instead of the code.
    gemini_model: str = field(default_factory=lambda: os.getenv("GEMINI_MODEL", "gemini-3.8-flash").strip())
    # Tried in order when the main model says "quota used up (429)" or "model not found".
    # WHY: each model has its OWN free daily limit, and Google retires old models (2.x went "no longer
    # available" in Dec 2026) — the app keeps working when the first model is gone or out of quota.
    gemini_fallback_models: tuple = field(default_factory=lambda: tuple(
        m.strip() for m in os.getenv("GEMINI_FALLBACK_MODELS", "gemini-3.6-flash,gemini-3.5-flash-lite,gemini-3.1-flash-lite").split(",") if m.strip()))

    # --- Storage ------------------------------------------------------------
    # Firestore (Google Cloud) when enabled, otherwise JSON files on disk.
    firestore_enabled: bool = field(default_factory=lambda: _flag("FIRESTORE_ENABLED"))
    data_dir: Path = field(default_factory=lambda: Path(os.getenv("DATA_DIR", "./data")).resolve())

    # --- Web serving --------------------------------------------------------
    # Where the built React app (frontend/dist) lives; the backend serves it so
    # the whole product is ONE Cloud Run service (one URL, one deploy command).
    static_dir: Path = field(
        default_factory=lambda: Path(
            os.getenv("STATIC_DIR", str(Path(__file__).resolve().parents[2] / "frontend" / "dist"))
        ).resolve()
    )
    # Comma-separated list of origins allowed to call the API from a browser:
    # the dev server + the Firebase Hosting frontend (vidya-nidan.web.app calls this Vercel API).
    cors_origins: tuple[str, ...] = field(
        default_factory=lambda: tuple(
            o.strip() for o in os.getenv(
                "CORS_ORIGINS",
                "http://localhost:5173,https://vidya-nidan.web.app,https://vidya-nidan.firebaseapp.com",
            ).split(",") if o.strip()
        )
    )

    # --- Abuse protection ---------------------------------------------------
    # AI calls cost money, so each IP gets a limited number per minute.
    ai_requests_per_minute: int = field(default_factory=lambda: int(os.getenv("AI_REQUESTS_PER_MINUTE", "12")))
    max_image_mb: int = field(default_factory=lambda: int(os.getenv("MAX_IMAGE_MB", "8")))

    # --- Demo / worst-case mode ---------------------------------------------
    # FORCE_DEMO=1 makes every request return built-in sample data. Used for a
    # stage demo when internet or the API key fails (worst-case preparation).
    force_demo: bool = field(default_factory=lambda: _flag("FORCE_DEMO"))

    # --- Teacher PIN ----------------------------------------------------------
    # NIDAN reports contain children's results. If TEACHER_PIN is set, viewing or
    # deleting reports needs this PIN (sent in the X-Teacher-Pin header).
    # WHY: without it anyone who knows the URL could read or delete the class data.
    teacher_pin: str = field(default_factory=lambda: os.getenv("TEACHER_PIN", "").strip())
    # RBAC add-on: emails that are teachers (comma-separated). They are joined with the teacher list
    # that teachers manage in the dashboard ("Teachers jodo"). Only ENFORCED when STRICT_TEACHERS=1;
    # off by default for the demo (then any signed-in Google account may open as teacher).
    teacher_emails: tuple[str, ...] = field(default_factory=lambda: tuple(
        e.strip().lower() for e in os.getenv("TEACHER_EMAILS", "").split(",") if e.strip()))
    strict_teachers: bool = field(default_factory=lambda: os.getenv("STRICT_TEACHERS", "").strip().lower() in ("1", "true", "yes"))
    # NIDAN reports are deleted automatically after this many days (data minimisation, SEC-06).
    report_retention_days: int = field(default_factory=lambda: int(os.getenv("REPORT_RETENTION_DAYS", "90")))

    # --- Nemotron BACKUP (NVIDIA, OpenAI-compatible API) ----------------------
    # Used ONLY when Gemini fails (quota/limit/outage) and ONLY for text tasks
    # (study packs, doubts). Nemotron cannot read photos.
    # The UI always shows honestly which model answered.
    nemotron_api_key: str = field(default_factory=lambda: os.getenv("NEMOTRON_API_KEY", "").strip())
    nemotron_base_url: str = field(
        default_factory=lambda: os.getenv("NEMOTRON_BASE_URL", "https://integrate.api.nvidia.com/v1").strip().rstrip("/")
    )
    # Set this to the exact model id shown on build.nvidia.com (e.g. your Nemotron 3 Ultra id).
    nemotron_model: str = field(
        default_factory=lambda: os.getenv("NEMOTRON_MODEL", "nvidia/llama-3.3-nemotron-super-49b-v1").strip()
    )
    # Gemma 4 = Google's OPEN model, served by the same Gemini API key (2nd fallback, reads photos too).
    gemma_models: tuple = field(default_factory=lambda: tuple(
        m.strip() for m in os.getenv("GEMMA_MODELS", "gemma-4-26b-a4b-it,gemma-4-31b-it").split(",") if m.strip()))
    # Seconds to wait for the backup. Kept under Vercel's 60 s cap so a slow answer becomes a clean
    # fallback (offline pack / clear error) instead of a 504 "timed out" page.
    nemotron_timeout: float = field(default_factory=lambda: float(os.getenv("NEMOTRON_TIMEOUT", "45")))
    # Total AI time per request (Vercel cuts at 60 s → keep 50 s so we answer with the offline pack, not a 504).
    ai_budget_sec: float = field(default_factory=lambda: float(os.getenv("AI_BUDGET_SEC", "50")))
    # Max seconds for the FIRST Gemini model; the rest of the budget is left for Gemma / Nemotron.
    gemini_step_sec: float = field(default_factory=lambda: float(os.getenv("GEMINI_STEP_SEC", "25")))
    # Optional second Nemotron model tried if the main one fails (empty = none; nano-9b-v2 was retired).
    nemotron_fast_model: str = field(
        default_factory=lambda: os.getenv("NEMOTRON_FAST_MODEL", "").strip())

    @property
    def gemini_configured(self) -> bool:
        return bool(self.gemini_api_key) or (self.use_vertex and bool(self.gcp_project))

    @property
    def nemotron_configured(self) -> bool:
        return bool(self.nemotron_api_key and self.nemotron_model)

    @property
    def firebase_service_account(self) -> dict | None:
        """FIREBASE_SERVICE_ACCOUNT = the key file's JSON, raw or base64 (one line, easy to paste in Vercel).
        When set, Firestore is used automatically. Returns None when unset or unreadable."""
        raw = os.getenv("FIREBASE_SERVICE_ACCOUNT", "").strip()
        if not raw:
            return None
        import base64
        import json as _json

        try:
            text = raw if raw.startswith("{") else base64.b64decode(raw).decode("utf-8")
            info = _json.loads(text)
            return info if info.get("type") == "service_account" else None
        except Exception:
            return None

    @property
    def ai_configured(self) -> bool:
        # True when at least one AI provider is set up (Gemini primary, Nemotron backup).
        return self.gemini_configured or self.nemotron_configured


settings = Settings()
