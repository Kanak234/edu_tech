# VIDYA — Smart Education with Gemini

**Turn any YouTube lecture into timestamped notes, a quiz, a mind map and an interactive 3D simulation. Help teachers find *why* a child makes mistakes with NIDAN.**

Built for the **Google Elite Hackathon 2026 — Digital Campus on Google Cloud Hack Sprint** (theme: *Smart Education*), SGSU Bhopal.

![Python](https://img.shields.io/badge/Python-3.12-3776AB?logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-backend-009688?logo=fastapi&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![Three.js](https://img.shields.io/badge/Three.js-3D-000000?logo=threedotjs)
![Gemini](https://img.shields.io/badge/Gemini-Vertex%20AI-4285F4?logo=googlegemini&logoColor=white)
![Cloud Run](https://img.shields.io/badge/Google%20Cloud-Run%20%2B%20Firestore-4285F4?logo=googlecloud&logoColor=white)

![Home](docs/screenshots/home.png)

## The problem

- Indian students learn mostly from **YouTube lectures**, but watching is passive. They have no notes or self-test, and abstract concepts like projectile motion, BSTs or atomic shells stay abstract.
- In foundational classes, a teacher marks a worksheet **3/5** but doesn't learn **why** the child is wrong. Without that, the teacher can't plan the next lesson for that child.

## What VIDYA does

| Module | For | What happens |
|---|---|---|
| **Lecture Lens** | Students | Paste a YouTube link. **Gemini watches the video** and returns timestamped notes, a 6-question quiz, a mind map, key concepts and the best-fitting **3D simulation** with values from the lecture. |
| **Smart quiz loop** | Students | A wrong answer shows **"▶ Rewatch at 12:34"**, which jumps the video to the exact second that concept is taught. |
| **3D Lab** | Students (Class 6–12 + college) | 14 hand-built simulations with sliders and live formulas, grouped by subject. **Physics:** projectile, pendulum, spring–mass (SHM), waves, convex lens image formation, Ohm's-law circuit. **Chemistry:** Bohr atom, gas laws (kinetic theory), VSEPR molecule shapes. **Biology:** plant & animal cell, DNA double helix with unzipping. **Astronomy:** solar system (Kepler). **CS:** sorting, BST. |
| **Class 6–12 library** | Students | 190 syllabus topics (CBSE/NCERT): Science, Maths, Social Science (History, Geography, Civics, Economics), Physics, Chemistry, Biology, CS. Every topic has an **AI study pack** (notes, quiz, mind map, 3D lab), an **Ask a question** box, and links to official NCERT books. Works offline from built-in key points. |
| **Time Map** | Students | The world's borders from **3000 BCE to 2010** on one slider, with India-first notes for each era. Zoom to Asia, South Asia or Europe. Linked from history topics. |
| **NIDAN** | Teachers | Photo of a child's worksheet (subtraction/addition/Hindi/English reading). Gemini Vision checks each answer, finds the **mistake pattern** (e.g. "subtracts the smaller digit from the larger instead of borrowing"), and gives 5 targeted practice questions, a classroom tip and a Hindi message for parents. |
| **Teacher dashboard** | Teachers | Class **heatmap** (students × mistake types) that separates gaps the whole class shares from gaps only some children have. |
| **My Progress** | Students | Quiz history and the concepts to revise, stored only in the student's browser. |

### Small features that make a big difference (v1.1)
| Feature | Why it matters |
|---|---|
| 🎲 **Tukka detector** | Students mark each answer Pakka (sure) or Tukka (guess). A lucky guess is **not** counted as learnt. |
| 🔁 **Aaj revise karo** | Wrong and tukka questions come back after 1 → 3 → 7 → 14 days (spaced repetition). |
| 🙋 **Doubt poochho** | Ask about the lecture and get an answer plus **"▶ Explained at 12:34"**, instead of re-watching 40 minutes. |
| 🃏 **Flashcards** | Key concepts as flip cards for active recall. |
| 🔗 **Share at the exact second** | Link opens the video at that moment. One-tap WhatsApp share for study groups. |
| 📶 **Low-data mode** | Videos load on tap, no thumbnails, lighter 3D. Made for mobile data and cheap phones. |
| 🔒 **Teacher PIN** | Children's NIDAN reports are protected (`TEACHER_PIN`). |
| ⌨️ **Keyboard quiz** | `1–4`, `G` (tukka), `Enter`. |

Known gaps are listed honestly in [docs/GAPS.md](docs/GAPS.md).

| Mind map | Quiz loop |
|---|---|
| ![Mind map](docs/screenshots/mindmap.png) | ![Quiz](docs/screenshots/quiz.png) |

| 3D Lab: projectile | 3D Lab: solar system |
|---|---|
| ![Projectile](docs/screenshots/lab_projectile.png) | ![Solar system](docs/screenshots/lab_solar_system.png) |

| 3D Lab: BST | NIDAN diagnosis |
|---|---|
| ![BST](docs/screenshots/lab_bst.png) | ![NIDAN](docs/screenshots/nidan.png) |

### New in v1.3
- **Simple Home** — one question, "What do you want to do?", and 6 big tiles in plain words.
- **हिंदी button** — the EN ⇄ हिं switch in the header turns menus and buttons into Hindi.
- **Video always gives something** — if the video can't be opened, VIDYA uses its captions, and if those are blocked too, its title (clearly labelled).
- **AI check** — open `/api/health?deep=1` to see if Gemini and Nemotron are really answering.

### New in v1.2
- **Works offline (PWA)** — install it on the phone; after one online visit every page, the topic list and the 3D labs open without internet.
- **🎤 Voice doubts** — speak your question in Hindi or English.
- **Smooth video jumps** — clicking a timestamp seeks the video instead of reloading it.
- **3-week retest** — wrong/tukka answers come back after 1, 3, 7, 14 and 21 days.

## Why the simulations are reliable

Gemini **does not write 3D code live**, because that could break on stage. We hand-built 14 tested templates. Gemini only **chooses** one and fills in parameter values, and the backend **clamps** every value to a safe range (`backend/app/simulations.py`).

## Architecture

```mermaid
flowchart LR
  U[Student / Teacher<br/>browser] -->|HTTPS| CR[Cloud Run<br/>FastAPI + React build]
  CR -->|YouTube URL / photo + JSON schema| G[Gemini on Vertex AI]
  CR -->|fallback: captions| YT[YouTube transcript]
  CR <-->|lesson cache, NIDAN reports| FS[(Firestore)]
  U -->|quiz progress| LS[(localStorage)]
```

- **One container**: FastAPI serves the API **and** the built React app (one URL, one deploy).
- **Structured output**: Pydantic schemas are passed to Gemini as `response_schema`, so the API returns valid JSON with no text parsing.
- **Cache**: an analysed video is saved in Firestore, and the second open is instant.
- **Gemini primary, Nemotron backup**: if Gemini hits a limit, text tasks (captions analysis, doubts) fall back to NVIDIA Nemotron, and the UI shows honestly which model answered.
- **Demo mode**: if the AI or internet fails, every screen still works with clearly labelled sample data (`FORCE_DEMO=true`).

## Run locally (2 terminals)

```bash
# 1) backend  (http://localhost:8080)
cd backend && pip install -r requirements-dev.txt && echo GEMINI_API_KEY=your_key > .env && uvicorn app.main:app --reload --port 8080
```
```bash
# 2) frontend (http://localhost:5173, proxies /api to the backend)
cd frontend && npm install && npm run dev
```
Without a key, the app runs in **demo mode**. Get a key at <https://aistudio.google.com/apikey>.

Production-style (one server): `cd frontend && npm run build && cd ../backend && uvicorn app.main:app --port 8080` and open http://localhost:8080.

## Deploy to Google Cloud Run

```bash
bash deploy.sh YOUR_PROJECT_ID
```
This enables the APIs, creates Firestore, grants Vertex AI access and deploys to Cloud Run (Mumbai). You can also deploy from **GitHub Actions** with keys kept in GitHub Secrets (`.github/workflows/deploy.yml`). See [docs/DEPLOY.md](docs/DEPLOY.md).

## Tests

```bash
cd backend && python -m pytest -q    # 33 tests: link parsing, clamping, caching, fallback, NIDAN, rate limit
```

## Project structure

```
backend/app/
  main.py          routes, rate limit, security headers, serves React build
  curriculum.py    Class 6–12 topic library + topic study packs
  lecture.py       YouTube → study pack (Gemini video → captions fallback → cache)
  nidan.py         worksheet photo → diagnosis + class heatmap
  gemini.py        the ONLY file that talks to Gemini (API key or Vertex AI)
  schemas.py       JSON shapes Gemini must return
  simulations.py   catalog of 3D templates + safe slider ranges
  storage.py       Firestore or local JSON files
  youtube.py       link parsing, title, transcript
  demo_data.py     labelled sample data for offline demos
frontend/src/
  pages/           Home, LessonPage, LabPage, NidanPage, Dashboard, ProgressPage, Legal, NotFound
  components/      VideoPlayer, NotesView, QuizView, MindMap, SimLab, SimCanvas, NidanReport
  sims/            14 three.js simulation templates (physics, chemistry, biology, astronomy, CS)
docs/              PRD, TRD, UI brief, deploy guide, team plan, demo script
```

## Docs

- [Product requirements (PRD)](docs/PRD.md)
- [Technical design (TRD)](docs/TRD.md)
- [UI/UX brief](docs/UI_BRIEF.md)
- [Deploy guide](docs/DEPLOY.md)
- [Team plan, risks and demo script](docs/TEAM_PLAN.md)

## Credits & licences

Gemini (Google), historical border data from [historical-basemaps](https://github.com/aourednik/historical-basemaps) by A. Ourednik (GPL-3.0, loaded at runtime), three.js (MIT), React (MIT), FastAPI (MIT), youtube-transcript-api (MIT). Videos remain the property of their creators. VIDYA embeds them with YouTube's privacy-enhanced player and does not copy them.

**Team:** Rahul (captain), Kanak Prabhakar, Kaushal, Ankit.
