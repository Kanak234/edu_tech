#!/usr/bin/env bash
# firebase_setup.sh — Firestore (free Spark plan, Rs 0) for VIDYA on Vercel, from a Linux terminal.
#
# WHAT IT DOES (each step is safe to run again):
#   1. picks your Google Cloud project (default: vidya-kanak-2026)
#   2. turns on the Firestore API and creates the database in Mumbai (asia-south1)
#   3. makes a robot account "vidya-vercel" that may ONLY read/write Firestore (role: Cloud Datastore User)
#   4. downloads its key to ~/vidya-firebase-key.json and prints it as ONE base64 line
#      → you paste that line in Vercel as FIREBASE_SERVICE_ACCOUNT (the key never goes to GitHub)
#   5. (optional) links the project to Firebase + deploys firestore.rules (deny-all for browsers)
# NO billing is needed or linked: Spark/free tier = 1 GB storage, 50k reads + 20k writes per day.
#
# USAGE:  bash <(curl -sSL https://raw.githubusercontent.com/Kanak234/edu_tech/main/scripts/firebase_setup.sh) vidya-kanak-2026
set -euo pipefail

PROJECT="${1:-vidya-kanak-2026}"
SA="vidya-vercel"
SA_EMAIL="$SA@$PROJECT.iam.gserviceaccount.com"
KEY="$HOME/vidya-firebase-key.json"

say() { printf '\n\033[1;36m▶ %s\033[0m\n' "$*"; }

# `bash <(curl …)` does not read ~/.bashrc, so gcloud's folder is not on PATH yet → add it ourselves.
[ -f "$HOME/google-cloud-sdk/path.bash.inc" ] && source "$HOME/google-cloud-sdk/path.bash.inc"
for d in "$HOME/google-cloud-sdk/bin" /usr/lib/google-cloud-sdk/bin /snap/bin; do
  [ -x "$d/gcloud" ] && export PATH="$d:$PATH"
done
command -v gcloud >/dev/null || { echo "gcloud not found — run scripts/gcp_setup.sh first (it installs gcloud)."; exit 1; }
gcloud auth list --filter=status:ACTIVE --format='value(account)' | grep -q . || gcloud auth login

say "1/5 Project: $PROJECT"
gcloud config set project "$PROJECT" >/dev/null

say "2/5 Firestore API + database (Mumbai)"
gcloud services enable firestore.googleapis.com
if gcloud firestore databases describe --database='(default)' >/dev/null 2>&1; then
  echo "Database already exists — ok."
else
  gcloud firestore databases create --location=asia-south1 --type=firestore-native
fi

say "3/5 Robot account with Firestore-only access"
gcloud iam service-accounts describe "$SA_EMAIL" >/dev/null 2>&1 || \
  gcloud iam service-accounts create "$SA" --display-name="VIDYA on Vercel (Firestore only)"
gcloud projects add-iam-policy-binding "$PROJECT" --member="serviceAccount:$SA_EMAIL" \
  --role="roles/datastore.user" --condition=None >/dev/null
echo "Role Cloud Datastore User given."

say "4/5 Key file"
if [ ! -s "$KEY" ]; then
  gcloud iam service-accounts keys create "$KEY" --iam-account="$SA_EMAIL"
  chmod 600 "$KEY"
fi
echo
echo "════════ COPY THE LINE BELOW → Vercel → Settings → Environment Variables ════════"
echo "Name:  FIREBASE_SERVICE_ACCOUNT     (Production + Preview, mark it Sensitive)"
echo "Value:"
base64 -w0 "$KEY"; echo
echo "═════════════════════════════════════════════════════════════════════════════════"
echo "Keep $KEY secret. Never commit it, never share it in WhatsApp."

say "5/5 (optional) Firebase console link + security rules"
if command -v npx >/dev/null; then
  read -r -p "Link project to Firebase and deploy firestore.rules now? [y/N] " ans </dev/tty || ans=n
  if [[ "${ans,,}" == y* ]]; then
    tmp="$(mktemp -d)"
    curl -sSL -o "$tmp/firestore.rules" https://raw.githubusercontent.com/Kanak234/edu_tech/main/firestore.rules
    printf '{"firestore":{"rules":"firestore.rules"}}' > "$tmp/firebase.json"
    (cd "$tmp" && npx -y firebase-tools login --no-localhost \
      && (npx -y firebase-tools projects:addfirebase "$PROJECT" || true) \
      && npx -y firebase-tools deploy --only firestore:rules --project "$PROJECT")
  fi
else
  echo "Node/npx not installed — skipped (not needed for the app to work)."
fi

say "Done. Now in Vercel: add the variable above → Deployments → Redeploy."
