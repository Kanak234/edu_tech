# VIDYA — Smart Education with Gemini

**A free study helper for Class 6–12: pick a chapter and get notes, a quiz, a mind map, flashcards, doubts answered by voice in Hindi or English, and 20 interactive 3D labs. Teachers use NIDAN to find *why* a child makes mistakes.**

Built for the **Google Elite Hackathon 2026 — Digital Campus on Google Cloud Hack Sprint** (theme: *Smart Education*), SGSU Bhopal.

![Python](https://img.shields.io/badge/Python-3.12-3776AB?logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-backend-009688?logo=fastapi&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![Three.js](https://img.shields.io/badge/Three.js-3D-000000?logo=threedotjs)
![Gemini](https://img.shields.io/badge/Gemini-Vertex%20AI-4285F4?logo=googlegemini&logoColor=white)
![Cloud Run](https://img.shields.io/badge/Google%20Cloud-Run%20%2B%20Firestore-4285F4?logo=googlecloud&logoColor=white)

![Home](docs/screenshots/home.png)

## The problem

- Many Class 6–12 students (often Hindi-medium, on cheap phones and patchy data) have **no one to ask a doubt** after class, no quick self-test, and abstract ideas like projectile motion or atomic shells stay abstract.
- In foundational classes, a teacher marks a worksheet **3/5** but doesn't learn **why** the child is wrong. Without that, the teacher can't plan the next lesson for that child.

## What VIDYA does

| Module | For | What happens |
|---|---|---|
| **3D Lab** | Students (Class 6–12 + college) | 20 hand-built simulations with sliders, live formulas and a **🎯 Quick quiz** that uses your own slider values. **Physics:** projectile, pendulum, spring–mass (SHM), waves, convex lens, Ohm's-law circuit, **AC generator** and **transformer** (EM induction). **Chemistry:** **Periodic Table reactions** (pick 2 elements → balanced equation, ionic/covalent bond, electrons moving), **electrolysis** (water 2 : 1, copper plating, Faraday's law), Bohr atom, gas laws, VSEPR shapes. **Biology:** **mitosis & meiosis**, **human heart & double circulation**, plant & animal cell, DNA. **Astronomy:** solar system — **tap the Sun, any planet or the Moon** for real facts and India's missions (Aditya-L1, Chandrayaan-3, Mangalyaan). **CS:** sorting, BST. |
| **Class 6–12 library** | Students | 190 syllabus topics (CBSE/NCERT): Science, Maths, Social Science (History, Geography, Civics, Economics), Physics, Chemistry, Biology, CS. Every topic has an **AI study pack** (notes, quiz, mind map, 3D lab), an **Ask a question** box, and links to official NCERT books. Works offline from built-in key points. |
| **Time Map** | Students | The world's borders from **3000 BCE to 2010** on one slider, with India-first notes for each era. Zoom to Asia, South Asia or Europe. Linked from history topics. |
| **NIDAN** | Teachers | Photo of a child's worksheet (subtraction/addition/Hindi/English reading). Gemini Vision checks each answer, finds the **mistake pattern** (e.g. "subtracts the smaller digit from the larger instead of borrowing"), and gives 5 targeted practice questions, a classroom tip and a Hindi message for parents. |
| **Teacher dashboard** | Teachers | Class **heatmap** (students × mistake types) that separates gaps the whole class shares from gaps only some children have. |
| **🔮 PYQ Pattern Predictor** | Class 10 & 12 board students | Pick **CBSE / JAC (Jharkhand) / Bihar Board** → class → subject. Paste past papers (year headings, up to ~10 years) and VIDYA does **real pattern recognition**: a chapter × year heatmap, questions that **repeat** across years, and a chance score (coverage + recent-year trend). The AI then writes a printable **likely-questions paper** from that evidence. Without papers it gives a clearly labelled AI estimate of the board's ~10-year pattern. Always shown as a revision guess, never a leak. |
| **My Progress** | Students | Quiz history and the concepts to revise, stored only in the student's browser. |

### Small features that make a big difference (v1.1)
| Feature | Why it matters |
|---|---|
| 🎲 **Tukka detector** | Students mark each answer Pakka (sure) or Tukka (guess). A lucky guess is **not** counted as learnt. |
| 🔁 **Aaj revise karo** | Wrong and tukka questions come back after 1 → 3 → 7 → 14 → 21 days (spaced repetition). |
| 🙋 **Doubt poochho** | Type or **speak** a doubt about the chapter; get a short, simple answer **in the same language you asked in** — English, Hinglish or Hindi (detected from the question). If the AI is busy, the answer comes from the chapter notes — never an error. |
| 🃏 **Flashcards** | Key concepts as flip cards for active recall. |
| 🔗 **Share** | One-tap WhatsApp share of a chapter's notes + quiz for study groups. |
| 📶 **Data saver** | Lighter 3D, and the whole app works **offline** after one visit (PWA). Made for mobile data and cheap phones. |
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

### v1.8 — Students in Firebase (9 Dec 2026)
- **Students using VIDYA** (Teacher dashboard): count, active today, chapters opened, quizzes, average score — saved in
  Google Firestore. Optional "Join your class" card (first name + class) on the Study page; otherwise anonymous id.
  Sent only after the notice is accepted; auto-deleted after 90 days. "Show sample students" adds clearly
  labelled sample rows for the demo (real count shown separately).
- **Firestore safety net**: any Firestore error falls back to files; 🩺 check does a real write+read and says
  "🔥 Firebase connected" or shows the exact error.

### v1.7 — No more 504 on "Read notes + quiz" (8 Dec 2026)
- **Time budget for AI**: one 50 s clock per request (Vercel cuts at 60 s). Gemini's first model gets max 25 s,
  every later step only the time left; steps are skipped when < 8 s remain → clean offline answer, never a 504 page.
  Tunable: `AI_BUDGET_SEC`, `GEMINI_STEP_SEC`.
- **Browser fallback**: 55 s stopwatch; on 504/5xx the app opens the instant offline pack (`offline: true`), with a
  🔄 AI notes button to try again.
- **Offline quiz**: chapters without AI now get an auto MCQ quiz from the syllabus key points (one right answer each).
- **🔊 Suno**: read any notes section aloud (browser voice, Hindi voice for Hindi packs).
- **🎯 Sirf galat wale**: after a quiz, retry only the wrong + tukka questions.

### v1.6 — Gemma 4 + simpler app (8 Dec 2026)
- **AI chain is now all-Google first:** Gemini 3.8 Flash → (if busy) **Gemma 4**, Google's open model, on the same API key — it also reads worksheet photos → (last) NVIDIA Nemotron for text. Every answer says which model wrote it.
- The **Revise** section was removed to keep the app simple (quizzes still explain every wrong answer).

### v1.5 — more labs, official India map, security fixes (6 Dec 2026)
- **Security (from Kaushal's security report):** teacher dashboard now *fails closed* (locked until a TEACHER_PIN of 6+ characters is set); public `/api/health` shows only on/off flags, the deep AI check is teacher-only; NIDAN uploads checked by real file signature; reports auto-deleted after 90 days (`REPORT_RETENTION_DAYS`); Content-Security-Policy on API and static site; rate limit no longer trusts a spoofable IP header; voice input allowed by Permissions-Policy; CI runs tests + pip-audit/npm audit on every push.
- 6 new 3D labs: AC generator, transformer, Periodic Table reactions, electrolysis, mitosis & meiosis, human heart.
- 🎯 Quick quiz in every lab (questions use your slider values; wrong answers go to Revise).
- Solar system: tap any body for its facts card; the camera follows it.
- Time Map: India shown with the **official Government of India boundary** (1945/1960/2010); tap any region → period + summary.

### v1.4 — YouTube video feature removed (6 Dec 2026)
Gemini could not open YouTube videos reliably (403) and captions were blocked on the server, so
the "paste a YouTube link" feature was **removed completely**. VIDYA now focuses on the Class 6–12
syllabus: every lesson is a chapter study pack, and doubts are answered from the chapter.

### New in v1.3
- **Simple Home** — one question, "What do you want to do?", and 6 big tiles in plain words.
- **हिंदी button** — the EN ⇄ हिं switch in the header turns menus and buttons into Hindi.
- **AI check** — open `/api/health?deep=1` to see if Gemini and Nemotron are really answering.

### New in v1.2
- **Works offline (PWA)** — install it on the phone; after one online visit every page, the topic list and the 3D labs open without internet.
- **🎤 Voice doubts** — speak your question in Hindi or English.
- **3-week retest** — wrong/tukka answers come back after 1, 3, 7, 14 and 21 days.

## Why the simulations are reliable

Gemini **does not write 3D code live**, because that could break on stage. We hand-built 14 tested templates. Gemini only **chooses** one and fills in parameter values, and the backend **clamps** every value to a safe range (`backend/app/simulations.py`).

## Future updates (planned)
- **Code Runner** — run and check code inside VIDYA (did not fit the 2-hour final-round update).
- **NIDAN in the student app** — full worksheet-diagnosis flow for the demo.
- **More boards** in the PYQ Predictor (UP, MP, WB, ICSE …), Class 11 and competitive exams.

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
cd backend && pip install -r requirements-dev.txt && python -m pytest -q    # 35 tests: study packs, doubts, NIDAN, security (PIN fail-closed, image check, headers, retention), rate limit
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
