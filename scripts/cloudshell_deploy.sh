#!/usr/bin/env bash
# cloudshell_deploy.sh — deploy VIDYA to Google Cloud from Google Cloud Shell:
#   backend (FastAPI)  -> Cloud Run  "vidya-nidaan" (Mumbai, asia-south1)
#   frontend (React)   -> Firebase Hosting site "vidya-nidaan"  (https://vidya-nidaan.web.app, Google CDN)
#   NAMES: a Google Cloud project ID can never be renamed, so the ID stays vidya-kanak-2026, but everything
#   people SEE is "vidya-nidaan": project display name, Cloud Run service, Firebase Hosting site + URL.
#   /api/**            -> Firebase Hosting rewrites to Cloud Run (same URL, no CORS)
#   data               -> Firestore (Mumbai) + firestore.rules (browsers blocked; only the server writes)
#
# USAGE (in Cloud Shell, inside the cloned repo):
#   bash scripts/cloudshell_deploy.sh vidya-kanak-2026
# Each step is safe to run again. Keys are typed hidden — they never appear on screen or in GitHub.
#
# COST GUARD: Cloud Run needs billing ON (Google asks for it even inside the free tier).
# min-instances 0 + max-instances 2 + free tiers (Cloud Run 2M requests/month, Firebase Hosting 10 GB/month)
# keep a hackathon demo at about Rs 0. A Rs 10 budget ALERT emails you at 50% / 100% (alerts do not hard-stop).
set -euo pipefail

PROJECT="${1:-vidya-kanak-2026}"
REGION="asia-south1"
SERVICE="vidya-nidaan"        # Cloud Run service name (must match firebase.json rewrites)
SITE="vidya-nidaan"           # Firebase Hosting site → https://vidya-nidaan.web.app
DISPLAY_NAME="vidya-nidaan"   # project name shown in the Console (the ID itself can't change)
cd "$(dirname "$0")/.."   # repo root

say() { printf '\n\033[1;36m▶ %s\033[0m\n' "$*"; }

say "1/7 Project: $PROJECT"
gcloud config set project "$PROJECT" >/dev/null
gcloud projects describe "$PROJECT" --format='value(projectId)' >/dev/null
gcloud projects update "$PROJECT" --name="$DISPLAY_NAME" >/dev/null && echo "✅ Display name: $DISPLAY_NAME (ID stays $PROJECT)"

say "2/7 Billing check (Cloud Run + Cloud Build need it)"
if [ "$(gcloud billing projects describe "$PROJECT" --format='value(billingEnabled)')" != "True" ]; then
  echo "❌ Billing is OFF for $PROJECT."
  echo "   Your billing accounts:"; gcloud billing accounts list
  echo "   Link an OPEN one:  gcloud billing projects link $PROJECT --billing-account=XXXXXX-XXXXXX-XXXXXX"
  echo "   (If every account shows OPEN=False, Google needs payment setup in the Console → Billing first.)"
  exit 1
fi
echo "✅ Billing is on."
BILL_ID="$(gcloud billing projects describe "$PROJECT" --format='value(billingAccountName)' | sed 's#billingAccounts/##')"
gcloud services enable billingbudgets.googleapis.com >/dev/null
if ! gcloud billing budgets list --billing-account="$BILL_ID" --format='value(displayName)' 2>/dev/null | grep -qx 'vidya-10-rupees'; then
  gcloud billing budgets create --billing-account="$BILL_ID" --display-name='vidya-10-rupees' \
    --budget-amount=10INR --filter-projects="projects/$PROJECT" \
    --threshold-rule=percent=0.5 --threshold-rule=percent=1.0 >/dev/null \
    && echo "✅ Rs 10 budget alert created." || echo "⚠️ Budget alert not created (do it in Console → Billing → Budgets)."
else
  echo "✅ Rs 10 budget alert already exists."
fi

say "3/7 Keys (typed hidden; press Enter to skip one)"
[ -n "${GEMINI_API_KEY:-}" ]  || { read -r -s -p "Gemini API key: " GEMINI_API_KEY </dev/tty; echo; }
[ -n "${NEMOTRON_API_KEY:-}" ] || { read -r -s -p "NVIDIA Nemotron API key (optional): " NEMOTRON_API_KEY </dev/tty; echo; }
TEACHER_PIN="${TEACHER_PIN:-}"
while [ "${#TEACHER_PIN}" -lt 6 ]; do
  read -r -s -p "Teacher PIN (min 6 chars): " TEACHER_PIN </dev/tty; echo
done
export GEMINI_API_KEY="${GEMINI_API_KEY:-}" NEMOTRON_API_KEY="${NEMOTRON_API_KEY:-}" TEACHER_PIN

say "4/7 Build permission for Cloud Run source deploys"
PROJECT_NUMBER="$(gcloud projects describe "$PROJECT" --format='value(projectNumber)')"
SA="${PROJECT_NUMBER}-compute@developer.gserviceaccount.com"
gcloud services enable run.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com \
  firestore.googleapis.com secretmanager.googleapis.com firebasehosting.googleapis.com >/dev/null
for ROLE in roles/cloudbuild.builds.builder roles/logging.logWriter roles/artifactregistry.writer roles/storage.objectViewer; do
  gcloud projects add-iam-policy-binding "$PROJECT" --member="serviceAccount:$SA" --role="$ROLE" \
    --condition=None >/dev/null
done
echo "✅ Done."

say "5/7 Backend → Cloud Run (5–8 min the first time)"
REGION="$REGION" SERVICE="$SERVICE" bash deploy.sh "$PROJECT"
RUN_URL="$(gcloud run services describe "$SERVICE" --region "$REGION" --format='value(status.url)')"

say "6/7 Frontend build"
(cd frontend && npm ci --no-audit --no-fund && npm run build)

say "7/7 Firebase Hosting + Firestore rules"
command -v firebase >/dev/null || npm i -g firebase-tools >/dev/null
firebase login --no-localhost || true
firebase projects:addfirebase "$PROJECT" 2>/dev/null || true   # "already exists" is fine
# Own Hosting site name → https://vidya-nidaan.web.app (site names are global; fails if someone else has it)
if ! firebase hosting:sites:get "$SITE" --project "$PROJECT" >/dev/null 2>&1; then
  firebase hosting:sites:create "$SITE" --project "$PROJECT" || {
    echo "❌ Site name '$SITE' is taken. Edit SITE in this script and \"site\" in firebase.json (e.g. vidya-nidaan-app), then run again."; exit 1; }
fi
firebase deploy --only hosting,firestore:rules --project "$PROJECT" --non-interactive

echo
echo "════════════════════════════════════════════════════════"
echo "✅ VIDYA is live"
echo "   App (Firebase Hosting): https://$SITE.web.app"
echo "   API (Cloud Run):        $RUN_URL"
echo "   Check:  curl -s https://$SITE.web.app/api/health"
echo "════════════════════════════════════════════════════════"
