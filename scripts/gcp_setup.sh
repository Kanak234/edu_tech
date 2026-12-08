#!/usr/bin/env bash
# gcp_setup.sh — ONE script for a fresh Linux laptop: install gcloud, log in, create/select the
# project, link billing, deploy VIDYA to Cloud Run (deploy.sh) and publish the Firestore rules.
# Run:  bash <(curl -sSL https://raw.githubusercontent.com/Kanak234/edu_tech/main/scripts/gcp_setup.sh) [PROJECT_ID]
# Keys are typed by you (hidden input) and go straight to Google Secret Manager — never into code.
set -euo pipefail
PROJECT="${1:-vidya-edu-2026}"
ask() { read -r -p "$1" REPLY </dev/tty; printf '%s' "$REPLY"; }                     # visible input
ask_secret() { read -r -s -p "$1" REPLY </dev/tty; echo >&2; printf '%s' "$REPLY"; }  # hidden input

echo "==> 1/7 gcloud CLI"
if ! command -v gcloud >/dev/null; then
  curl -sSL https://sdk.cloud.google.com | bash -s -- --disable-prompts --install-dir="$HOME"
fi
[ -f "$HOME/google-cloud-sdk/path.bash.inc" ] && source "$HOME/google-cloud-sdk/path.bash.inc"

echo "==> 2/7 Google login (a browser window opens)"
gcloud auth list --filter=status:ACTIVE --format='value(account)' | grep -q . || gcloud auth login

echo "==> 3/7 Project: $PROJECT"
gcloud projects describe "$PROJECT" >/dev/null 2>&1 || gcloud projects create "$PROJECT" --name="VIDYA"
gcloud config set project "$PROJECT"

echo "==> 4/7 Billing"
if [ "$(gcloud billing projects describe "$PROJECT" --format='value(billingEnabled)' 2>/dev/null)" != "True" ]; then
  gcloud billing accounts list
  BILL="$(ask 'Billing ACCOUNT_ID upar se copy karke paste karo (jaise 01AB23-...): ')"
  gcloud billing projects link "$PROJECT" --billing-account="$BILL"
fi

echo "==> 5/7 Code"
cd "$HOME"
[ -d edu_tech ] || git clone https://github.com/Kanak234/edu_tech.git
cd edu_tech && git pull --ff-only

echo "==> 6/7 Keys (typing is hidden) + deploy to Cloud Run"
GEMINI_API_KEY="$(ask_secret 'Gemini API key: ')"
NEMOTRON_API_KEY="$(ask_secret 'Nemotron API key (Enter = skip): ')"
TEACHER_PIN="$(ask_secret 'Teacher PIN (6+ characters): ')"
export GEMINI_API_KEY NEMOTRON_API_KEY TEACHER_PIN
bash deploy.sh "$PROJECT"

echo "==> 7/7 Firebase: add project + publish Firestore rules (deny all browser access)"
npx -y firebase-tools@latest login
npx -y firebase-tools@latest projects:addfirebase "$PROJECT" || true
npx -y firebase-tools@latest deploy --only firestore:rules --project "$PROJECT"
echo "==> All done. The 'Live at' link above is VIDYA on Google Cloud."
