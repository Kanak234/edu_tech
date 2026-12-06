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

## Settings (Cloud Run → Edit → Variables)
| Variable | Meaning |
|---|---|
| `USE_VERTEX_AI` / `GOOGLE_CLOUD_PROJECT` / `GOOGLE_CLOUD_LOCATION` | Vertex AI access (set by the script) |
| `GEMINI_API_KEY` | Alternative to Vertex (from Secret Manager) |
| `GEMINI_MODEL` | Change this if a model is renamed or retired |
| `FIRESTORE_ENABLED` | `true` on Cloud Run |
| `FORCE_DEMO` | `true` = sample data only (stage emergency switch) |
| `TEACHER_PIN` | PIN for the NIDAN teacher dashboard (recommended) |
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
