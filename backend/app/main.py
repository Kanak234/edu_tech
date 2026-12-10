"""
main.py — the web server (FastAPI). Every URL of the app is defined here.

API ROUTES
  GET  /api/health            -> is the server up, is AI connected, which storage
  GET  /api/simulations       -> catalog of 3D simulation templates + slider ranges
  GET  /api/lecture/{id}      -> open a cached study pack (lecture or topic)
  GET  /api/curriculum        -> Class 6–12 topic library
  POST /api/topic             -> AI study pack for one syllabus topic
  POST /api/doubt             -> ask a doubt about a chapter (lecture.py)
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

from . import accounts, curriculum, lecture, nidan, roster, users
from .config import settings
from .schemas import (ActivityRequest, DoubtRequest, LoginRequest, RecheckRequest, RegionRequest,
                      RosterStudentRequest, TeacherLoginRequest, TeacherSignupRequest, TopicRequest)
from .simulations import catalog_for_client
from .storage import FirestoreStore, SafeStore, get_store

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
log = logging.getLogger("vidya")

app = FastAPI(title="VIDYA — Smart Education API", version="1.0.0")

# CORS: the dev server (:5173) and the Firebase Hosting frontend call this API from another origin.
app.add_middleware(
    CORSMiddleware,
    allow_origins=list(settings.cors_origins),
    # Any of OUR Firebase Hosting sites (vidya-*.web.app / vidya-*.firebaseapp.com), so a new
    # Hosting site (e.g. on another Google Cloud project) works without editing Vercel settings.
    # Anchored regex: only our "vidya-" names on Google's own hosting domains, nothing else.
    allow_origin_regex=r"https://vidya-[a-z0-9-]{1,40}\.(web\.app|firebaseapp\.com)",
    allow_methods=["GET", "POST", "DELETE"],
    allow_headers=["Content-Type", "X-Teacher-Pin", "Authorization"],
)


# ---------------------------------------------------------------------------
# Security headers on every response (basic web hardening checklist).
# ---------------------------------------------------------------------------
# Content-Security-Policy (SEC-07): the browser may load code only from our own site; styles/fonts
# also from Google Fonts; data only from our API and the Time Map border files on GitHub.
# The SAME policy is set for the static site in vercel.json — keep the two in sync.
# Google login (Firebase Auth) needs: apis.google.com script, the Firebase auth APIs, the
# <project>.firebaseapp.com sign-in frame/popup, and Google profile photos.
CSP = ("default-src 'self'; script-src 'self' https://apis.google.com; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; "
       "font-src 'self' https://fonts.gstatic.com; img-src 'self' data: blob: https://lh3.googleusercontent.com; "
       "connect-src 'self' https://raw.githubusercontent.com https://identitytoolkit.googleapis.com "
       "https://securetoken.googleapis.com https://www.googleapis.com; "
       "frame-src https://*.firebaseapp.com https://accounts.google.com; worker-src 'self'; manifest-src 'self'; "
       "object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'self'")


@app.middleware("http")
async def security_headers(request: Request, call_next):
    response = await call_next(request)
    response.headers.setdefault("Content-Security-Policy", CSP)
    response.headers.setdefault("X-Content-Type-Options", "nosniff")
    response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
    response.headers.setdefault("X-Frame-Options", "SAMEORIGIN")
    # camera for NIDAN worksheet photos, microphone for 🎤 voice doubts — our own site only
    response.headers.setdefault("Permissions-Policy", "camera=(self), microphone=(self), geolocation=()")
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


def _client_ip(request: Request) -> str:
    """Real client IP for rate limiting (SEC-04). The LEFT-most X-Forwarded-For entry can be typed
    by anyone, so we never trust it: Vercel's own header first, else the RIGHT-most XFF entry
    (added by the platform's load balancer), else the socket address."""
    if v := request.headers.get("x-vercel-forwarded-for"):
        return v.split(",")[0].strip()
    if xff := request.headers.get("x-forwarded-for"):
        return xff.split(",")[-1].strip()
    return request.client.host if request.client else "?"


def _check_rate(request: Request) -> None:
    ip = _client_ip(request)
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
def health(request: Request, deep: bool = False, x_teacher_pin: str | None = Header(default=None)):
    # PUBLIC part = only on/off flags the UI badge needs (SEC-03: no model names, no storage details).
    info = {
        "status": "ok",
        "ai_connected": settings.ai_configured and not settings.force_demo,
        "gemini": settings.gemini_configured,
        "backup": settings.nemotron_configured,
        "demo_mode": settings.force_demo or not settings.ai_configured,
        "teacher_pin_required": True,
        # Which Firebase project's logins this server accepts (a public id, not a secret). The setup
        # script compares it with the project it configured, so a mismatch is caught before the demo.
        "login_project": users.firebase_project() or None,
    }
    if deep:
        # /api/health?deep=1 makes one tiny REAL call to every AI model (uses quota), so it is
        # teacher-only (X-Teacher-Pin header) and rate-limited. The Teacher dashboard has a button for it.
        _check_teacher_pin(x_teacher_pin, request)
        _check_rate(request)
        from . import gemini
        store = get_store()
        info.update({
            "ai_backend": "vertex-ai" if settings.use_vertex else ("gemini-api" if settings.gemini_api_key else "none"),
            "model": settings.gemini_model,
            "backup_model": settings.nemotron_model if settings.nemotron_configured else None,
            "live": gemini.ping(),
        })
        # Storage: real write+read test when Firestore is configured; "file" = temporary Vercel disk.
        if isinstance(store, SafeStore):
            info.update(store.check())
        else:
            info["storage"] = "firestore" if isinstance(store, FirestoreStore) else "file (temporary — Firebase key not set)"
    return info


@app.get("/api/simulations")
def simulations():
    return catalog_for_client()


@app.post("/api/doubt")
def ask_doubt(body: DoubtRequest, request: Request):
    _check_rate(request)
    try:
        return lecture.ask_doubt(body.lesson_id, body.question, body.language, body.mode)
    except lecture.LectureError as exc:
        raise HTTPException(exc.status, str(exc)) from exc


@app.get("/api/curriculum")
def get_curriculum():
    # Class 6–12 topic library (science, maths, social science) with official study links
    return curriculum.list_topics()


@app.post("/api/topic")
def topic_pack(body: TopicRequest, request: Request):
    if not body.offline:
        _check_rate(request)  # the offline pack uses no AI → never rate-limited
    try:
        return curriculum.study_pack(body.topic_id, body.language, refresh=body.refresh, offline=body.offline)
    except lecture.LectureError as exc:
        raise HTTPException(exc.status, str(exc)) from exc


@app.post("/api/region")
def region(body: RegionRequest, request: Request):
    # Time Map: tap a region -> period + short summary (AI, cached per region+era).
    from . import timemap
    cached = timemap.get_store().get(timemap.COLLECTION, timemap._key(body.name, body.era))
    if not cached:
        _check_rate(request)  # only AI calls count against the rate limit
    return timemap.region_info(body.name, body.ruler, body.era, body.era_note)


@app.get("/api/lecture/{lesson_id}")
def get_lecture(lesson_id: str):
    lesson = lecture.get_lesson(lesson_id) or curriculum.get_topic_pack(lesson_id)
    if not lesson:
        raise HTTPException(404, "Lesson not found.")
    return lesson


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


MIN_PIN_LEN = 6


def _teacher_ok(pin: str | None) -> bool:
    # compare_digest = constant-time compare, so the PIN can't be guessed by timing.
    return len(settings.teacher_pin) >= MIN_PIN_LEN and hmac.compare_digest((pin or "").encode(), settings.teacher_pin.encode())


def _check_teacher_pin(pin: str | None, request: Request | None = None) -> None:
    """RBAC gate for every teacher API. Allowed if EITHER:
      1. Authorization: Bearer <VIDYA teacher token> from a teacher account (accounts.py) — checked on
         the server, so a student cannot open class data even by calling the API directly; OR
      2. the school's Teacher PIN in X-Teacher-Pin (guests / old way).
    FAIL CLOSED (SEC-01): without a token, a strong TEACHER_PIN must be set on the server."""
    auth = (request.headers.get("authorization", "") if request is not None else "").strip()
    if auth.lower().startswith("bearer ") and accounts.is_teacher_token(auth[7:].strip()):
        return
    if len(settings.teacher_pin) < MIN_PIN_LEN:
        raise HTTPException(503, f"Teacher dashboard is locked: the server has no TEACHER_PIN (min {MIN_PIN_LEN} characters) yet.")
    if not _teacher_ok(pin):
        if request is not None:
            _check_rate(request)  # wrong guesses count against the rate limit (slows brute force)
        raise HTTPException(401, "Teacher PIN required.")


@app.get("/api/nidan/reports")
def nidan_reports(request: Request, sample: bool = False, x_teacher_pin: str | None = Header(default=None)):
    _check_teacher_pin(x_teacher_pin, request)
    # sample=1 adds clearly labelled SAMPLE reports (never saved) so the demo dashboard is not empty.
    reports = nidan.list_reports() + (nidan.sample_reports() if sample else [])
    return {"reports": reports, "summary": nidan.class_summary(reports)}


@app.post("/api/nidan/reports/{report_id}/recheck")
def recheck_nidan_report(report_id: str, body: RecheckRequest, request: Request):
    # GAP FIX: the child's practice score after the diagnosis (Diagnose -> Fix -> Verify).
    # No PIN: it is sent from the same screen that just showed the report, and the 12-char random
    # report id acts as the key. It only ADDS a score (nothing is read back) and is rate-limited.
    _check_rate(request)
    try:
        return nidan.save_recheck(report_id, body.correct, body.total, body.first_try)
    except nidan.NidanError as exc:
        raise HTTPException(exc.status, str(exc)) from exc


@app.delete("/api/nidan/reports/{report_id}")
def delete_nidan_report(report_id: str, request: Request, x_teacher_pin: str | None = Header(default=None)):
    _check_teacher_pin(x_teacher_pin, request)
    if not nidan.delete_report(report_id):
        raise HTTPException(404, "Report not found.")
    return {"deleted": report_id}


@app.post("/api/login")
def login_route(body: LoginRequest, request: Request):
    # Login screen: Firebase ID token -> verified here -> users/{uid} in Firestore (see users.py).
    _check_rate(request)
    try:
        return users.login(body.id_token, body.sid, body.role)
    except users.LoginError as exc:
        raise HTTPException(exc.status, str(exc)) from exc


# ---------------------------------------------------------------------------
# "Class manage karo" (Teacher PIN): class list with parent contacts.
# ---------------------------------------------------------------------------
@app.get("/api/roster")
def roster_list(request: Request, x_teacher_pin: str | None = Header(default=None)):
    _check_teacher_pin(x_teacher_pin, request)
    return {"students": roster.list_students()}


@app.post("/api/roster")
def roster_add(body: RosterStudentRequest, request: Request, x_teacher_pin: str | None = Header(default=None)):
    _check_teacher_pin(x_teacher_pin, request)
    return roster.add_student(body.model_dump())


@app.delete("/api/roster/{student_id}")
def roster_delete(student_id: str, request: Request, x_teacher_pin: str | None = Header(default=None)):
    _check_teacher_pin(x_teacher_pin, request)
    if not roster.delete_student(student_id):
        raise HTTPException(404, "Student not found.")
    return {"deleted": student_id}


# ---------------------------------------------------------------------------
# Teacher accounts = VIDYA's own teacher database (accounts.py). Works without Firebase Auth.
# ---------------------------------------------------------------------------
@app.post("/api/teacher/signup")
def teacher_signup(body: TeacherSignupRequest, request: Request):
    _check_rate(request)  # spam protection
    try:
        return accounts.signup(body.name, body.email, body.password, body.school)
    except accounts.AccountError as exc:
        raise HTTPException(exc.status, str(exc)) from exc


@app.post("/api/teacher/login")
def teacher_login(body: TeacherLoginRequest, request: Request):
    _check_rate(request)  # wrong passwords count against the rate limit (slows guessing)
    try:
        return accounts.login(body.email, body.password)
    except accounts.AccountError as exc:
        raise HTTPException(exc.status, str(exc)) from exc


@app.get("/api/teachers")
def teachers_list(request: Request, x_teacher_pin: str | None = Header(default=None)):
    # Teacher database (no password hashes ever leave the server). Teacher-only.
    _check_teacher_pin(x_teacher_pin, request)
    return {"teachers": accounts.list_teachers()}


@app.delete("/api/teachers/{email}")
def teachers_delete(email: str, request: Request, x_teacher_pin: str | None = Header(default=None)):
    _check_teacher_pin(x_teacher_pin, request)
    if not accounts.delete_teacher(email):
        raise HTTPException(404, "Teacher not found.")
    return {"deleted": email}


@app.get("/api/users")
def users_overview(request: Request, x_teacher_pin: str | None = Header(default=None)):
    # Teacher dashboard: who logged in. Emails are personal data → PIN only.
    _check_teacher_pin(x_teacher_pin, request)
    return users.overview()


@app.post("/api/activity")
def activity(body: ActivityRequest, request: Request):
    # Student usage → Firestore (see students.py for exactly what is saved and why).
    from . import students
    if not students.allow(_client_ip(request)):
        raise HTTPException(429, "Too many requests — please wait a minute.")
    return students.record(body.sid, body.event, name=body.name, cls=body.cls, topic_id=body.topic_id,
                           title=body.title, score=body.score, total=body.total)


@app.get("/api/students")
def students_overview(request: Request, sample: bool = False, x_teacher_pin: str | None = Header(default=None)):
    # Teacher-only: how many students used VIDYA, quizzes, average score (+ optional labelled samples).
    _check_teacher_pin(x_teacher_pin, request)
    from . import students
    return students.overview(include_sample=sample)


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
