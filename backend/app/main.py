"""
main.py — the web server (FastAPI). Every URL of the app is defined here.

API ROUTES
  GET  /api/health            -> is the server up, is AI connected, which storage
  GET  /api/simulations       -> catalog of 3D simulation templates + slider ranges
  POST /api/lecture           -> YouTube link -> study pack   (lecture.py)
  GET  /api/lecture/{id}      -> open a cached study pack (lecture or topic)
  GET  /api/curriculum        -> Class 6–12 topic library
  POST /api/topic             -> AI study pack for one syllabus topic
  GET  /api/lectures/recent   -> recently analysed videos
  POST /api/doubt             -> ask a doubt about an analysed lecture
  POST /api/nidan             -> worksheet photo -> diagnosis (nidan.py)
  GET  /api/nidan/reports     -> all saved diagnoses + class heatmap
  DELETE /api/nidan/reports/{id}
Everything else -> the built React app (frontend/dist), so ONE Cloud Run service
serves both the website and the API.

FLOW: browser -> these routes -> lecture.py / nidan.py -> gemini.py + storage.py
"""

from __future__ import annotations

import hmac
import logging
import threading
import time
from collections import defaultdict, deque

from fastapi import FastAPI, File, Form, Header, HTTPException, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse, PlainTextResponse, Response
from fastapi.staticfiles import StaticFiles

from . import curriculum, lecture, nidan
from .config import settings
from .schemas import DoubtRequest, LectureRequest, TopicRequest
from .simulations import catalog_for_client
from .storage import FirestoreStore, get_store

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
log = logging.getLogger("vidya")

app = FastAPI(title="VIDYA — Smart Education API", version="1.0.0")

# CORS: only needed in development, when React runs on :5173 and the API on :8080.
app.add_middleware(
    CORSMiddleware,
    allow_origins=list(settings.cors_origins),
    allow_methods=["GET", "POST", "DELETE"],
    allow_headers=["Content-Type", "X-Teacher-Pin"],
)


# ---------------------------------------------------------------------------
# Security headers on every response (basic web hardening checklist).
# ---------------------------------------------------------------------------
@app.middleware("http")
async def security_headers(request: Request, call_next):
    response = await call_next(request)
    response.headers.setdefault("X-Content-Type-Options", "nosniff")
    response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
    response.headers.setdefault("X-Frame-Options", "SAMEORIGIN")
    response.headers.setdefault("Permissions-Policy", "camera=(self), microphone=()")
    # Cloud Run serves HTTPS; HSTS tells browsers to always use HTTPS.
    if request.url.scheme == "https" or request.headers.get("x-forwarded-proto") == "https":
        response.headers.setdefault("Strict-Transport-Security", "max-age=31536000; includeSubDomains")
    return response


# ---------------------------------------------------------------------------
# Rate limiter for the AI endpoints (spam protection + cost control).
# Sliding window: remember request times per IP for the last 60 seconds.
# In-memory is enough for one Cloud Run instance at a hackathon scale.
# ---------------------------------------------------------------------------
_hits: dict[str, deque] = defaultdict(deque)
_hits_lock = threading.Lock()


def _check_rate(request: Request) -> None:
    ip = (request.headers.get("x-forwarded-for") or (request.client.host if request.client else "?")).split(",")[0].strip()
    now = time.time()
    with _hits_lock:
        window = _hits[ip]
        while window and now - window[0] > 60:
            window.popleft()
        if len(window) >= settings.ai_requests_per_minute:
            raise HTTPException(429, "Too many requests — please wait a minute and try again.")
        window.append(now)


# ---------------------------------------------------------------------------
# API routes
# ---------------------------------------------------------------------------
@app.get("/api/health")
def health(deep: bool = False):
    # /api/health?deep=1 makes one TINY real call to Gemini and Nemotron and says exactly what is wrong
    # (quota over / bad key / ok). Normal /api/health makes no AI call (it is polled by the UI).
    store = get_store()
    info = {
        "status": "ok",
        "ai_connected": settings.ai_configured and not settings.force_demo,
        "ai_backend": "vertex-ai" if settings.use_vertex else ("gemini-api" if settings.gemini_api_key else "none"),
        "gemini": settings.gemini_configured,
        "backup": settings.nemotron_model if settings.nemotron_configured else None,
        "model": settings.gemini_model,
        "storage": "firestore" if isinstance(store, FirestoreStore) else "file",
        "demo_mode": settings.force_demo or not settings.ai_configured,
        "teacher_pin_required": bool(settings.teacher_pin),
    }
    if deep:
        from . import gemini
        info["live"] = gemini.ping()
    return info


@app.get("/api/simulations")
def simulations():
    return catalog_for_client()


@app.post("/api/lecture")
def analyze_lecture(body: LectureRequest, request: Request):
    if not body.demo:
        _check_rate(request)
    try:
        # Plain `def` (not async): FastAPI runs it in a thread, so a 40 s Gemini
        # call does not block other users.
        return lecture.analyze_lecture(str(body.url), body.language, refresh=body.refresh, demo=body.demo)
    except lecture.LectureError as exc:
        raise HTTPException(exc.status, str(exc)) from exc


@app.post("/api/doubt")
def ask_doubt(body: DoubtRequest, request: Request):
    _check_rate(request)
    try:
        return lecture.ask_doubt(body.lesson_id, body.question, body.language)
    except lecture.LectureError as exc:
        raise HTTPException(exc.status, str(exc)) from exc


@app.get("/api/curriculum")
def get_curriculum():
    # Class 6–12 topic library (science, maths, social science) with official study links
    return curriculum.list_topics()


@app.post("/api/topic")
def topic_pack(body: TopicRequest, request: Request):
    _check_rate(request)
    try:
        return curriculum.study_pack(body.topic_id, body.language, refresh=body.refresh)
    except lecture.LectureError as exc:
        raise HTTPException(exc.status, str(exc)) from exc


@app.get("/api/lecture/{lesson_id}")
def get_lecture(lesson_id: str):
    lesson = lecture.get_lesson(lesson_id) or curriculum.get_topic_pack(lesson_id)
    if not lesson:
        raise HTTPException(404, "Lesson not found.")
    return lesson


@app.get("/api/lectures/recent")
def recent_lectures():
    return lecture.recent_lessons()


@app.post("/api/nidan")
async def diagnose(
    request: Request,
    photo: UploadFile | None = File(default=None),
    student: str = Form(default=""),
    grade: str = Form(default=""),
    subject: str = Form(default="auto"),
    demo: bool = Form(default=False),
):
    if not demo:
        _check_rate(request)
    data, mime = b"", ""
    if photo is not None:
        # Read at most max size + 1 byte: enough to detect "too big" without loading a huge file.
        data = await photo.read(settings.max_image_mb * 1024 * 1024 + 1)
        mime = (photo.content_type or "").lower()
    elif not demo and settings.ai_configured and not settings.force_demo:
        raise HTTPException(400, "Please attach a photo of the worksheet.")
    try:
        # Gemini call is blocking -> run it in a worker thread from this async route.
        from starlette.concurrency import run_in_threadpool

        return await run_in_threadpool(
            nidan.diagnose, data, mime, student=student, grade=grade, subject=subject, demo=demo
        )
    except nidan.NidanError as exc:
        raise HTTPException(exc.status, str(exc)) from exc


def _check_teacher_pin(pin: str | None) -> None:
    # compare_digest = constant-time compare, so the PIN can't be guessed by timing.
    if settings.teacher_pin and not hmac.compare_digest((pin or "").encode(), settings.teacher_pin.encode()):
        raise HTTPException(401, "Teacher PIN required.")


@app.get("/api/nidan/reports")
def nidan_reports(x_teacher_pin: str | None = Header(default=None)):
    _check_teacher_pin(x_teacher_pin)
    reports = nidan.list_reports()
    return {"reports": reports, "summary": nidan.class_summary(reports)}


@app.delete("/api/nidan/reports/{report_id}")
def delete_nidan_report(report_id: str, x_teacher_pin: str | None = Header(default=None)):
    _check_teacher_pin(x_teacher_pin)
    if not nidan.delete_report(report_id):
        raise HTTPException(404, "Report not found.")
    return {"deleted": report_id}


@app.get("/robots.txt", include_in_schema=False)
def robots(request: Request):
    # SEO: built from the real host name, so it is correct on any Cloud Run URL or custom domain.
    base = str(request.base_url).rstrip("/")
    return PlainTextResponse(f"User-agent: *\nAllow: /\nDisallow: /api/\nSitemap: {base}/sitemap.xml\n")


@app.get("/sitemap.xml", include_in_schema=False)
def sitemap(request: Request):
    base = str(request.base_url).rstrip("/")
    pages = ["/", "/lab", "/nidan", "/privacy", "/terms"]
    urls = "".join(f"<url><loc>{base}{p}</loc></url>" for p in pages)
    xml = f'<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">{urls}</urlset>'
    return Response(xml, media_type="application/xml")


@app.api_route("/api/{rest:path}", methods=["GET", "POST", "PUT", "DELETE", "PATCH"])
def api_not_found(rest: str):
    # Unknown API path -> clean JSON 404 (instead of the React page).
    return JSONResponse({"detail": f"Unknown API route: /api/{rest}"}, status_code=404)


# ---------------------------------------------------------------------------
# Serve the React build (single-page app). Real files (JS/CSS/images) are served
# directly; any other path returns index.html so React Router can handle it
# (React shows its own 404 page for unknown routes).
# ---------------------------------------------------------------------------
if settings.static_dir.exists():
    assets = settings.static_dir / "assets"
    if assets.exists():
        app.mount("/assets", StaticFiles(directory=assets), name="assets")

    @app.get("/{full_path:path}", include_in_schema=False)
    def spa(full_path: str):
        candidate = (settings.static_dir / full_path).resolve()
        # Only serve files that are really inside static_dir (blocks ../ tricks).
        if full_path and candidate.is_file() and settings.static_dir in candidate.parents:
            return FileResponse(candidate)
        return FileResponse(settings.static_dir / "index.html")
else:
    log.info("No frontend build at %s — API only (run `npm run build` in frontend/).", settings.static_dir)
