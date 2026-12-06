# TRD: VIDYA

> **Update 6 Dec 2026:** the YouTube "Lecture Lens" feature was removed (Gemini could not open videos; captions blocked on the server). Sections about pasting a YouTube link, video timestamps or the video player are historical. Current product: Class 6–12 chapter study packs, voice doubts, 3D labs, Time Map, NIDAN.


## Architecture
One Cloud Run service runs **FastAPI**, which serves `/api/*` and the **React build** (SPA fallback). Gemini runs through **Vertex AI** (service-account auth, no key in code) or an AI Studio key from Secret Manager. Lessons and NIDAN reports are stored in **Firestore**, with JSON files as the local and fallback store. Quiz progress lives in browser `localStorage`.

## Stack & why
| Layer | Choice | Reason |
|---|---|---|
| AI backup | NVIDIA Nemotron via OpenAI-compatible HTTPS (`NEMOTRON_*`) | Used only when Gemini fails, and only for text tasks. The output is validated against the same Pydantic schema, and the provider is shown in the UI (`source` field). |
| AI | Gemini (`GEMINI_MODEL`, default `gemini-3.8-flash`) via `google-genai` | Reads YouTube URLs and images directly. Structured JSON output. Fast and cheap. The model name is an env var because names change. |
| Backend | FastAPI + Pydantic | Pydantic models act as both API docs and the Gemini `response_schema`. Sync routes run in a threadpool, so long AI calls don't block. |
| Frontend | React 19 + Vite + react-router | Lazy-loaded pages; three.js is split into its own chunk. |
| 3D | three.js + OrbitControls | 8 deterministic templates in `frontend/src/sims`. |
| Storage | Firestore / FileStore | Same interface (`storage.py`). Firestore errors fall back to files. |
| Hosting | Cloud Run (asia-south1) via Cloud Build from `Dockerfile` | Scales to zero, HTTPS by default, one command (`deploy.sh`). |

## API
| Method | Path | Body | Returns |
|---|---|---|---|
| GET | `/api/health` | – | ai_connected, ai_backend, model, storage, demo_mode |
| GET | `/api/simulations` | – | catalog `{id: {title, description, params{label,min,max,step,default,unit}}}` |
| POST | `/api/lecture` | `{url, language, refresh?, demo?}` | lesson (see `schemas.LectureAI` + id, video_id, url, source, cached) |
| GET | `/api/lecture/{id}` | – | cached lesson |
| GET | `/api/lectures/recent` | – | 12 newest lesson cards |
| POST | `/api/nidan` | multipart: photo, student, grade, subject, demo | report (see `schemas.NidanAI` + score, id) |
| GET | `/api/nidan/reports` | – | `{reports, summary{columns, rows, error_totals}}` |
| DELETE | `/api/nidan/reports/{id}` | – | `{deleted}` |
| GET | `/robots.txt`, `/sitemap.xml` | – | built from the request host |

## Lecture pipeline
`parse_video_id` → cache lookup `lessons/{videoId}_{lang}` → Gemini(video part + prompt, schema) → on error: captions via youtube-transcript-api → Gemini(text) → `normalize()` (drop broken MCQs, clamp timestamps, `sanitize_simulation`) → save → return.

## Data model (Firestore)
- `lessons/{videoId}_{language}`: title, subject, summary, notes[], key_concepts[], quiz[], mindmap_root, mindmap[], simulation{template_id, params{}, …}, video_id, url, language, source, created_at.
- `nidan_reports/{id}`: student (first name/roll only), grade, subject, detected_subject, items[], error_patterns[] (recounted server-side), score, practice[], teacher_tip, parent_message_hindi, created_at. **Photos are never stored.**

## Security & performance
No secrets in the frontend. Keys via env/Secret Manager. HTTPS + HSTS on Cloud Run. Security headers (nosniff, frame options, referrer policy). Per-IP rate limit on AI routes. Upload type and size checks. Path-traversal-safe static serving and storage keys. CORS only for the dev origin. Images shrunk client-side. Lesson cache. three.js lazy-loaded.

## Trade-offs (ADR summary)
1. **Templates instead of AI-generated 3D code**: reliability on stage beats unlimited variety.
2. **One container**: simplest deploy. The API and site scale together, which is fine at hackathon scale.
3. **Progress in localStorage**: no login needed and no personal data on the server. Progress doesn't sync across devices (future: Firebase Auth).
4. **In-memory rate limiter**: per instance only. Use Cloud Armor/Redis at scale.

## Known limitations
- Gemini's YouTube-URL input works only for **public** videos. Very long videos may hit model/token limits.
- The captions fallback may be blocked from cloud IPs by YouTube. In that case the user sees a clear error.
- Analysis takes ~20–60 s on the first open (cached afterwards).
