#!/usr/bin/env bash
# firebase_hosting_deploy.sh — VIDYA frontend on Firebase Hosting (FREE Spark plan, no billing needed).
#   https://vidya-nidan.web.app  → React app from Google's CDN
#   API calls go to the existing Vercel backend (https://vidya-nidan.vercel.app), which already allows
#   this origin in CORS (backend/app/config.py) — Firebase's free plan cannot run a Python backend.
# When billing works later, use scripts/cloudshell_deploy.sh instead (Cloud Run + Hosting, one URL).
#
# USAGE in Google Cloud Shell:
#   git clone https://github.com/Kanak234/edu_tech.git ~/edu_tech 2>/dev/null; cd ~/edu_tech && git pull -q && bash scripts/firebase_hosting_deploy.sh
set -euo pipefail
PROJECT="${1:-vidya-nidan}"
API="${API_BASE:-https://vidya-nidan.vercel.app}"
cd "$(dirname "$0")/.."
say() { printf '\n\033[1;36m▶ %s\033[0m\n' "$*"; }

say "1/4 Check: backend is up ($API)"
curl -fsS "$API/api/health" >/dev/null && echo "✅ Vercel backend answers." || { echo "❌ $API/api/health not reachable — check Vercel first."; exit 1; }

say "2/4 Build frontend (API → $API)"
(cd frontend && npm ci --no-audit --no-fund && VITE_API_BASE="$API" npm run build)

say "3/4 Firebase login + link project $PROJECT"
command -v firebase >/dev/null || npm i -g firebase-tools >/dev/null
firebase login --no-localhost || true
firebase projects:addfirebase "$PROJECT" 2>/dev/null || true   # "already a Firebase project" is fine

say "4/4 Deploy to Firebase Hosting"
firebase deploy --only hosting --project "$PROJECT" --non-interactive

echo
echo "════════════════════════════════════════════════"
echo "✅ VIDYA is live on Firebase:  https://$PROJECT.web.app"
echo "   (backend: $API)"
echo "════════════════════════════════════════════════"
