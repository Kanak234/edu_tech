# Deploy guide

## Prerequisites (once)
1. A Google Cloud project with **billing enabled** (hackathon credits work).
2. The `gcloud` CLI installed, then `gcloud auth login`.

## One command
```bash
bash deploy.sh YOUR_PROJECT_ID
```
The script uses **Vertex AI** (Cloud Run's service account, so no key is needed). To use an AI Studio key instead (stored in Secret Manager):
```bash
GEMINI_API_KEY=your_key bash deploy.sh YOUR_PROJECT_ID
```
On Windows, run it from **Git Bash** or Cloud Shell (shell.cloud.google.com, which has gcloud ready): clone the repo there and run the same command.

At the end it prints the live URL and calls `/api/health`. Check that `"ai_connected": true` and `"storage": "firestore"`.

## Testing deploy on Vercel (before Google Cloud is ready)
`vercel.json` + `api/index.py` run the SAME FastAPI app as a Vercel Python function, and Vercel serves the React build.
1. vercel.com → Add New → Project → import `Kanak234/edu_tech` (leave Framework = Other, keep the settings from vercel.json).
2. Environment Variables: `GEMINI_API_KEY`, `NEMOTRON_API_KEY`, `NEMOTRON_MODEL`, and **`TEACHER_PIN` (required, 6+ characters — without it the teacher dashboard stays locked)**.
3. Deploy, then open `<url>/api/health`.
Limits: storage is temporary (`/tmp`), so cache and NIDAN reports can disappear. Each request has a 60 s limit. Use Cloud Run for the final demo.

## Deploy from GitHub (keys in GitHub Secrets)
The repo is public, so keys live only in **GitHub Secrets**. They are readable only inside GitHub Actions, so the workflow `.github/workflows/deploy.yml` copies them into **Google Secret Manager** and Cloud Run reads them from there.
1. Repo → Settings → Secrets and variables → Actions. Add `GCP_PROJECT_ID`, `GCP_SA_KEY` (service-account JSON), and optionally `NEMOTRON_API_KEY`, `GEMINI_API_KEY`, `TEACHER_PIN`. You can also add a repository *variable* `NEMOTRON_MODEL`.
2. Actions tab → **Deploy to Cloud Run** → Run workflow. It runs the tests first and deploys only if they pass.

## Gemini primary, Nemotron backup
Gemini does all the work. If a **text-only** Gemini call fails (quota/limit/outage), Nemotron answers instead: captions-based lecture analysis and "Doubt poochho". Nemotron cannot watch videos or read worksheet photos, so those stay Gemini-only. The UI always shows which model answered ("Gemini · video", "Nemotron (backup) · captions", "Answered by Nemotron (backup)").

## Settings (Cloud Run → Edit → Variables)
| Variable | Meaning |
|---|---|
| `USE_VERTEX_AI` / `GOOGLE_CLOUD_PROJECT` / `GOOGLE_CLOUD_LOCATION` | Vertex AI access (set by the script) |
| `GEMINI_API_KEY` | Alternative to Vertex (from Secret Manager) |
| `GEMINI_MODEL` | Change this if a model is renamed or retired |
| `FIRESTORE_ENABLED` | `true` on Cloud Run |
| `FORCE_DEMO` | `true` = sample data only (stage emergency switch) |
| `NEMOTRON_API_KEY` / `NEMOTRON_MODEL` / `NEMOTRON_BASE_URL` | Text-only backup model (from Secret Manager) |
| `TEACHER_PIN` | PIN for the NIDAN teacher dashboard — **required**, 6+ characters (dashboard is locked without it) |
| `REPORT_RETENTION_DAYS` | NIDAN reports are deleted after this many days (default 90) |
| `AI_REQUESTS_PER_MINUTE` | Per-IP limit for AI routes (default 12) |

## Before the demo (worst-case prep)
1. Analyse the 3 demo videos once on the **deployed** URL so they are cached in Firestore and open instantly on stage.
2. Keep a phone hotspot ready.
3. If AI or internet fails: open `/lab` (works with no AI), or set `FORCE_DEMO=true` (Cloud Run → Edit → Variables → Deploy) for labelled sample data.
4. Also record a 2-minute screen video of the full flow as a final backup.

## Troubleshooting
- `PERMISSION_DENIED` on Vertex AI: re-run `deploy.sh` (it grants `roles/aiplatform.user`) and wait 1–2 minutes.
- "Could not analyse this video": the video is private, age-restricted or too long. Try another one.
- Model not found: set `GEMINI_MODEL` to a current model from the Vertex AI Model Garden.
- Logs: `gcloud run services logs read vidya --region asia-south1`.


## Firestore / Firebase checklist (Cloud Run)
1. `deploy.sh` creates the Firestore database (Native mode, Mumbai `asia-south1`) and gives the Cloud Run service account the `datastore.user` role — nothing else is needed for the app to save data.
2. **Security rules:** from the terminal: `npx -y firebase-tools@latest projects:addfirebase <PROJECT_ID>` then `npx -y firebase-tools@latest deploy --only firestore:rules --project <PROJECT_ID>` (uses `firebase.json` + `firestore.rules`). Or by hand: open Firebase console → *Add project* → choose the same Google Cloud project → Firestore Database → **Rules** → paste `firestore.rules` from this repo (deny all) → **Publish**. The server still works (service accounts bypass rules); browsers get no direct access.
3. Collections used: `lessons` (topic study packs), `nidan_reports` (worksheet diagnoses, auto-deleted after `REPORT_RETENTION_DAYS`), `regions` (Time Map summaries). No index is needed (only single-field `created_at` sorting).
4. Do **not** add Firebase web config / keys to the frontend — VIDYA never talks to Firestore from the browser.

## Login (Firebase Authentication) + Firebase Hosting — one command (10 Dec 2026)
In Google Cloud Shell, logged in with the account that owns the project:

```bash
cd ~/edu_tech && git pull -q && bash scripts/firebase_login_setup.sh
```
It enables the APIs, adds Firebase, creates the web app, turns on email-link login + authorized domains,
builds with the login config, deploys to `https://<project>.web.app`, and prints the 5 Vercel variables.
Manual only: (1) first-time Firebase terms in the console if the script says so, (2) Authentication →
Sign-in method → **Google → Enable** (needs an OAuth client only the console creates).
Role (student/teacher) is chosen on the login screen and controls the UI; the teacher dashboard data is
still protected by the server's `TEACHER_PIN`.

### Login with roles (RBAC) — works WITHOUT Firebase Auth
- Login screen: 🎒 Student (name + class + roll) · 👩‍🏫 Teacher (email + password, Login / Naya account) · 🚪 Bina account (all features).
- Teacher accounts live in Firestore `teacher_accounts` (password = PBKDF2-SHA256 hash + salt). The server returns a signed token (7 days); every teacher API checks it (students are refused, deleted teachers lose access at once). The Teacher PIN still works for guests.
- Token signing key: `APP_SECRET` in Vercel (optional; otherwise derived from `TEACHER_PIN`). Keep it the same on all deploys.
- **Admins** (fixed in `backend/app/accounts.py` → `ADMINS`): kanak, rahul, kaushal, ankit. First login with the default password forces a new one — each admin should log in once *before* the demo and set their own password. Admin page: `/admin`. Log file: Admin → 📜 Log file → ⬇️ CSV.
- Google sign-in stays as an extra button: it needs **Firebase console → Authentication → Get started → Google ON** once. (The API route returns `BILLING_NOT_ENABLED` on the free plan; the console route is free.)
- **Class manage karo** (dashboard): students + parent contacts (SMS / call / WhatsApp from the teacher's phone). **Teacher database** panel: list / remove teacher accounts.
- Test data: the dashboard switch "🧪 Sample (test) data" shows labelled sample students + worksheets; nothing is saved.
