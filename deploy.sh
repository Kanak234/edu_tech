#!/usr/bin/env bash
# deploy.sh — one command to put VIDYA on Google Cloud Run.
#
#   bash deploy.sh <PROJECT_ID>            # Vertex AI + Firestore (recommended, GCP bonus)
#   GEMINI_API_KEY=xxx bash deploy.sh <ID> # use an AI Studio key instead of Vertex AI
#
# What it does (each step is safe to re-run):
#   1. turns on the needed Google Cloud APIs
#   2. creates the Firestore database (first time only)
#   3. lets Cloud Run's service account call Vertex AI + Firestore
#   4. builds the Dockerfile with Cloud Build and deploys it to Cloud Run (Mumbai region)
# Needs: gcloud CLI logged in (gcloud auth login) and billing enabled on the project.
set -euo pipefail

PROJECT_ID="${1:?Usage: bash deploy.sh <PROJECT_ID>}"
REGION="${REGION:-asia-south1}"          # Cloud Run region (Mumbai)
AI_LOCATION="${AI_LOCATION:-us-central1}" # Vertex AI region with all Gemini models
SERVICE="${SERVICE:-vidya-nidaan}"

gcloud config set project "$PROJECT_ID" >/dev/null
echo "==> Enabling APIs"
gcloud services enable run.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com \
  aiplatform.googleapis.com firestore.googleapis.com

echo "==> Firestore database (ignore 'already exists')"
gcloud firestore databases create --location="$REGION" --type=firestore-native 2>/dev/null || true

PROJECT_NUMBER="$(gcloud projects describe "$PROJECT_ID" --format='value(projectNumber)')"
SA="${PROJECT_NUMBER}-compute@developer.gserviceaccount.com"
echo "==> Granting Vertex AI + Firestore access to $SA"
for ROLE in roles/aiplatform.user roles/datastore.user; do
  gcloud projects add-iam-policy-binding "$PROJECT_ID" --member="serviceAccount:$SA" --role="$ROLE" \
    --condition=None >/dev/null
done

# TEACHER_PIN=<6+ chars> bash deploy.sh <ID>  -> unlocks the NIDAN teacher dashboard (locked without it).
ENV_VARS="TEACHER_PIN=${TEACHER_PIN:-},FIRESTORE_ENABLED=true,GOOGLE_CLOUD_PROJECT=$PROJECT_ID,GOOGLE_CLOUD_LOCATION=$AI_LOCATION,GEMINI_MODEL=${GEMINI_MODEL:-gemini-3.8-flash}"
if [[ -n "${GEMINI_API_KEY:-}" ]]; then
  # Key goes to Secret Manager — never into the code or the image.
  gcloud services enable secretmanager.googleapis.com
  printf '%s' "$GEMINI_API_KEY" | gcloud secrets create gemini-api-key --data-file=- 2>/dev/null \
    || printf '%s' "$GEMINI_API_KEY" | gcloud secrets versions add gemini-api-key --data-file=-
  gcloud secrets add-iam-policy-binding gemini-api-key --member="serviceAccount:$SA" \
    --role=roles/secretmanager.secretAccessor >/dev/null
  SECRET_FLAG=(--set-secrets "GEMINI_API_KEY=gemini-api-key:latest")
  ENV_VARS="$ENV_VARS,USE_VERTEX_AI=false"
else
  SECRET_FLAG=()
  ENV_VARS="$ENV_VARS,USE_VERTEX_AI=true"
fi

# Optional text-only backup model: NEMOTRON_API_KEY=xxx NEMOTRON_MODEL=<id> bash deploy.sh <ID>
if [[ -n "${NEMOTRON_API_KEY:-}" ]]; then
  gcloud services enable secretmanager.googleapis.com
  printf '%s' "$NEMOTRON_API_KEY" | gcloud secrets create nemotron-api-key --data-file=- 2>/dev/null \
    || printf '%s' "$NEMOTRON_API_KEY" | gcloud secrets versions add nemotron-api-key --data-file=-
  gcloud secrets add-iam-policy-binding nemotron-api-key --member="serviceAccount:$SA" \
    --role=roles/secretmanager.secretAccessor >/dev/null
  if [[ ${#SECRET_FLAG[@]} -gt 0 ]]; then SECRET_FLAG=(--set-secrets "GEMINI_API_KEY=gemini-api-key:latest,NEMOTRON_API_KEY=nemotron-api-key:latest")
  else SECRET_FLAG=(--set-secrets "NEMOTRON_API_KEY=nemotron-api-key:latest"); fi
  # Same backup model that is verified working on the Vercel deploy (override with NEMOTRON_MODEL=...)
  ENV_VARS="$ENV_VARS,NEMOTRON_MODEL=${NEMOTRON_MODEL:-nvidia/nemotron-3-ultra-550b-a55b}"
fi

# COST GUARD: 0 instances when idle (= ₹0), at most 2 when busy, 512 MiB each — a hackathon demo
# stays inside Cloud Run's free tier (2M requests + 180k vCPU-s + 360k GiB-s per month).
echo "==> Building and deploying to Cloud Run ($REGION)"
gcloud run deploy "$SERVICE" --source . --region "$REGION" --allow-unauthenticated \
  --memory 512Mi --cpu 1 --timeout 300 --min-instances 0 --max-instances 2 \
  --set-env-vars "$ENV_VARS" "${SECRET_FLAG[@]}"

URL="$(gcloud run services describe "$SERVICE" --region "$REGION" --format='value(status.url)')"
echo "==> Live at: $URL"
curl -fsS "$URL/api/health" && echo
