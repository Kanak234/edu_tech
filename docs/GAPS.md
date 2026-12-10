# Known gaps (honest list) — VIDYA v1.4

Status legend: **Fixed** · **Open** (with the plan) · **Removed** (feature dropped)

> **6 Dec 2026 — YouTube video feature removed.** Rows 1–4, 8 (video part), 10 (share at a second), 14 and 15 were about videos and no longer apply.

| # | Gap | Risk on stage | Status |
|---|---|---|---|
| 1 | Real Gemini + YouTube path never run end-to-end yet (tested only with mocks + demo mode) | High | **Open** — live test (6 Dec) showed Gemini failing in 0.5 s and the topic pack timing out (504). v1.3 adds: video → captions → **title-only** fallback, Nemotron 40 s timeout with thinking off, and `/api/health?deep=1` that names the exact problem (quota / key). Re-test after deploy |
| 2 | First analysis takes ~20–60 s in one blocking request | Medium | **Open** — pre-cache demo videos; rotating progress text already shown |
| 3 | Very long / private / age-restricted videos fail | Medium | **Open** — clear error + "try sample"; pick demo videos < 30 min |
| 4 | Captions fallback may be blocked by YouTube on Cloud Run IPs | Medium | **Open** — video path is primary; doubts fall back to the study-pack notes |
| 5 | Teacher dashboard was open to anyone with the URL (children's data) | High (privacy) | **Fixed in v1.1** — `TEACHER_PIN` |
| 6 | Quiz rewarded lucky guesses | Medium | **Fixed in v1.1** — Pakka/Tukka detector |
| 7 | Students forget after one quiz | Medium | **Fixed in v1.1** — spaced repetition ("Aaj revise karo") |
| 8 | A doubt meant re-watching the whole video | Medium | **Fixed in v1.1** — "Doubt poochho" with timestamp |
| 9 | Heavy on mobile data / cheap phones | Medium | **Fixed in v1.1** — Low-data mode |
| 10 | No easy way to share a confusing moment with friends | Low | **Fixed in v1.1** — link at exact second + WhatsApp share |
| 11 | Progress lives only in one browser (no login/sync) | Low | **Open** — future: Firebase Auth |
| 12 | Rate limit is in-memory per Cloud Run instance | Low | **Open** — fine for hackathon (max 3 instances) |
| 13 | Quiz answer index is sent to the browser (visible in DevTools) | Low | **Open** — acceptable for self-study; server-side grading if used for marks |
| 14 | Video jump reloads the YouTube iframe (brief flicker) | Low | **Fixed in v1.2** — IFrame API `seekTo` via postMessage, no reload |
| 15 | "Recently analysed" list is shared by all users | Low | **Open** — no personal data in it; per-user later |
| 16 | UI text is English only (content can be Hindi/Hinglish) | Low | **Fixed in v1.3** — EN ⇄ हिं button in the header (`frontend/src/i18n.js`: Home, menu, Study, Video pages) |
| 17 | KP logo watermark file not added yet | Low | **Open** — drop `logo-mark.svg` in `frontend/public/` |
| 18 | Nothing works without internet after the first visit | Medium | **Fixed in v1.2** — PWA: service worker pre-caches every page + topic list + lab catalogue; opened lessons stay offline (`frontend/public/sw.js`) |
| 19 | Typing doubts is hard for young / Hindi-speaking students | Low | **Fixed in v1.2** — 🎤 voice input (Web Speech API, hi-IN / en-IN; hidden where the browser has no support) |
| 20 | Old mistakes never come back after 2 weeks | Low | **Fixed in v1.2** — revision gaps now 1 → 3 → 7 → 14 → **21 days** (3-week retest) |
| 21 | Per-question class heatmap for teachers | Low | **Open** — quiz answers stay on the student's phone (privacy, no login); needs login + consent first |
| 22 | Background job + polling for long videos | Low | **Open** — Vercel functions are stateless (60 s cap); planned with Cloud Run + Firestore job doc |

PDF export: already available — "Print / Save as PDF" on every lesson (browser print stylesheet).
| 23 | Home page was confusing (7 tabs, product words) | Medium | **Fixed in v1.3** — Home = 6 task tiles ("What do you want to do?"), plain menu names, 3-step guides on Study and Video |
| 24 | Gemini could not open YouTube videos (403) and captions were blocked on Vercel | High | **Removed** — the video feature was dropped; lessons come from the Class 6–12 syllabus |
| 25 | Google retired Gemini 2.x models ("no longer available") | High | **Fixed** — 3.8 Flash → 3.6 Flash → 3.5 Flash-Lite → 3.1 Flash-Lite fallback chain; `/api/health?deep=1` checks each |
| 26 | NIDAN stopped at a practice sheet — no proof the gap actually closed | Medium | **Fixed (10 Dec)** — Gap Fix: child solves the 5 targeted questions on screen (hint after 1st miss, place-value blocks for subtraction, answer after 2nd), BEFORE vs AFTER bars, saved via `POST /api/nidan/reports/{id}/recheck`; dashboard shows "improved after gap-fix" (`GapFix.jsx`, `nidan.save_recheck`) |
| 27 | No login / no roles — teacher pages visible to everyone | Medium | **Fixed (10 Dec)** — first screen "Aap kaun hain?" (Student / Teacher) → Continue with Google / email link (Firebase Auth) / guest. Server verifies the Firebase ID token and saves `users/{uid}` (name, email, role) in Firestore; students don't see NIDAN/dashboard. Dashboard data still needs the server Teacher PIN (role is self-chosen). Needs VITE_FIREBASE_* + FIREBASE_PROJECT_ID in Vercel, else guest-only |
| 28 | Doubt box gave the full answer at once (copy-paste learning) | Low | **Fixed (10 Dec)** — 🧠 Seekho mode (idea from Gemini Guided Learning / Khanmigo): first step + a guiding question, then "Poora jawab dikhao" |
| 29 | Role-based login (student/teacher) | — | **Removed (10 Dec)** on the team's decision: roles + teacher code made the demo fragile. Login only records who studies; class data stays behind the server Teacher PIN. Possible add-on later: a teacher list that the school controls |
| 30 | Teacher could not see per-student performance at a glance; empty dashboard before real use | Medium | **Fixed (10 Dec)** — student table with accuracy bar, status (Madad chahiye / Theek / Bahut accha), weak chapters, login email, filters, expandable activity; "🧪 Sample (test) data" switch adds labelled sample students + worksheets (never saved) |
| 31 | No way to add students/teachers or reach parents without WhatsApp | Medium | **Fixed (10 Dec)** — "Class manage karo": add students + parent name/mobile/preferred channel; 📩 SMS / 📞 Call / WhatsApp buttons (teacher's own phone, works on basic phones) with an auto Hinglish message from the child's performance and 🔊 Hindi read-aloud; "Teachers jodo" list; NIDAN parent message also has SMS |
| 32 | Generic "AI-made" dark gradient look | Low | **Fixed (10 Dec)** — light "school notebook" design: paper + graph-squares background, ink text, brick-red/blackboard-green, serif headings (Fraunces) + Atkinson Hyperlegible body, hard sticker shadows, no glow |
| 33 | 118 of 192 chapters had no 3D lab; nothing helped students REMEMBER | Medium | **Fixed (10 Dec)** — theme "Visual memory": every chapter opens on a picture story (memory palace: idea → room of a house, icon + vivid picture + fact, "Test karo" recall mode, read-aloud). 10 new labs (magnet field lines, fractions, 3D solids, angles/trig unit circle, equation grapher, pH/indicators, Earth grid/interior/atmosphere, friction ramp, dice probability, number patterns) → 137/192 chapters have a lab that opens in the chapter's own view. History/civics use the Time Map + picture story |
| 34 | 7 Class 11–12 maths chapters (Sets, P&C, Binomial, Matrices, Integrals, Differential Eq., Vectors) and Stack had no picture | Medium | **Fixed (10 Dec evening)** — grapher modes "area under curve" (integral, Riemann strips) and "growth e^ax + slope field" (differential equations); new labs Vectors & Matrices (sum/dot/cross, determinant = area), Venn diagram (sets), Stack & Queue (LIFO/FIFO) + new Class 12 CS chapter; probability "heads in 6 coins" = binomial / nCr. **All 52 maths chapters now open a lab**; 33 labs, 145/193 chapters |
| 35 | Production polish | Low | **Done (10 Dec)** — service worker v16 (old offline copies refreshed), phone layout: lesson tabs (Visual memory) above the summary, header not sticky on phones, npm audit 0 high, 49 backend tests |
| 36 | Google login failed | High | **Fixed (10 Dec, final)** — (1) server only accepted tokens of the old project (FIREBASE_PROJECT_ID unset in Vercel) → now accepts the VIDYA Firebase project by default + any listed in FIREBASE_PROJECT_ID; (2) Vercel build had no VITE_FIREBASE_* → public web config is now built in as default; (3) a server save failure no longer traps the user on the login screen (app opens, chip shows ⚠); (4) every Firebase error now says exactly what to fix (e.g. enable Google provider, add authorized domain, allow popup) |
| 37 | Google login blocked: Firebase Auth not initialised (`configuration-not-found`); API init needs billing | High | **Worked around (10 Dec)** — RBAC is back with VIDYA's OWN login that needs no Firebase Auth: teacher accounts (email + password, PBKDF2 hash) in Firestore `teacher_accounts`, signed 7-day token checked on every teacher API; student login = name + class + roll; "Bina account ke shuru karo" keeps every feature. Google stays as an optional button once the console switch is ON |
