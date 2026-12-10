#!/usr/bin/env bash
# firebase_login_setup.sh — ONE command that sets up Firebase for VIDYA and redeploys the frontend.
#
# WHAT IT DOES (every step is safe to run again):
#   1. picks your Google Cloud project (argument, or the vidya-* project of this account)
#   2. turns on the Google APIs Firebase needs (free, no billing needed)
#   3. adds Firebase to the project (shows the REAL error if Google refuses)
#   4. creates the VIDYA web app in Firebase and reads its public config (apiKey, authDomain, …)
#   5. Firebase Authentication: turns ON "Email link (passwordless)" and adds the allowed websites
#      (vidya-nidan.vercel.app + this project's web.app / firebaseapp.com)
#   6. builds the frontend WITH that config (login screen gets "Continue with Google / email")
#   7. deploys it to Firebase Hosting → https://<project>.web.app (API stays on Vercel)
#   8. prints the 5 values to paste into Vercel + the ONE console click it cannot do (Google sign-in)
#
# USAGE in Google Cloud Shell (logged in with the account that owns the project):
#   cd ~/edu_tech && git pull -q && bash scripts/firebase_login_setup.sh [PROJECT_ID]
#
# WHY NOT 100% AUTOMATIC: turning ON the Google sign-in provider needs an OAuth client that only the
# Firebase console creates (one click). And a Google account that never used Firebase must accept the
# Firebase terms once in the console — Google allows that only in a browser.
set -uo pipefail
cd "$(dirname "$0")/.." || exit 1             # repo root, wherever the script is called from
API="${API_BASE:-https://vidya-nidan.vercel.app}"   # backend that the Firebase-hosted frontend calls
say()  { printf '\n\033[1;36m▶ %s\033[0m\n' "$*"; }
ok()   { printf '   \033[1;32m✅ %s\033[0m\n' "$*"; }
warn() { printf '   \033[1;33m⚠️  %s\033[0m\n' "$*"; }
die()  { printf '   \033[1;31m❌ %s\033[0m\n' "$*"; exit 1; }

# ---------- 1. project ----------
say "1/8 Project"
P="${1:-}"
if [ -z "$P" ]; then
  # Prefer vidya-nidan*, else vidya-kanak*, else the project Cloud Shell is set to.
  L="$(gcloud projects list --format='value(projectId)' --filter='projectId~^vidya' 2>/dev/null)"
  P="$(echo "$L" | grep -m1 -E '^vidya-nidaa?n' || echo "$L" | grep -m1 'vidya-kanak' || gcloud config get-value project 2>/dev/null)"
fi
[ -n "$P" ] || die "No project found. Run: bash scripts/firebase_login_setup.sh <PROJECT_ID>"
gcloud config set project "$P" >/dev/null 2>&1
ACCOUNT="$(gcloud config get-value account 2>/dev/null)"
ok "Project: $P   (Google account: $ACCOUNT)"

# ---------- 2. APIs ----------
say "2/8 Google APIs for Firebase (free)"
# firebase = add Firebase to a project; firebasehosting = web.app; identitytoolkit = Authentication;
# firestore = database for logins/reports. None of these needs billing.
gcloud services enable firebase.googleapis.com firebasehosting.googleapis.com identitytoolkit.googleapis.com \
  firestore.googleapis.com --project "$P" || die "Could not enable APIs (are you Owner of $P?)"
ok "APIs on"

# ---------- 3. Firebase CLI + add Firebase ----------
say "3/8 Firebase login + add Firebase to $P"
command -v firebase >/dev/null || npm i -g firebase-tools >/dev/null 2>&1
# Log in only if needed. In the browser choose $ACCOUNT, then paste the LONG code (4/0A…), not the session id.
firebase projects:list >/dev/null 2>&1 || firebase login --no-localhost || die "Firebase login failed"
if firebase projects:list --json 2>/dev/null | jq -e --arg p "$P" '.result[]? | select(.projectId==$p)' >/dev/null; then
  ok "Firebase already on $P"
else
  if ! OUT="$(firebase projects:addfirebase "$P" 2>&1)"; then
    # The project list can miss a project that IS already a Firebase project (then "add" fails too).
    # If its Firebase apps can be listed, Firebase is on — carry on instead of stopping.
    if firebase apps:list WEB --project "$P" >/dev/null 2>&1; then
      ok "Firebase already on $P (checked via its apps)"
    else
    echo "$OUT" | tail -5
    warn "Google refused to add Firebase from the command line. Usual reason: this account never accepted the Firebase terms."
    echo "   FIX (1 minute, browser, account $ACCOUNT):"
    echo "     https://console.firebase.google.com/  →  'Create a project'  →  'Add Firebase to Google Cloud project'"
    echo "     →  choose $P  →  accept terms  →  Analytics OFF  →  Continue.   Then run this same command again."
    exit 1
    fi
  else
    ok "Firebase added to $P"
  fi
fi

# ---------- 4. web app + its public config ----------
say "4/8 Firebase web app"
APP_ID="$(firebase apps:list WEB --project "$P" --json 2>/dev/null | jq -r '.result[0].appId // empty')"
if [ -z "$APP_ID" ]; then
  firebase apps:create WEB "VIDYA Web" --project "$P" >/dev/null || die "Could not create the web app"
  APP_ID="$(firebase apps:list WEB --project "$P" --json | jq -r '.result[0].appId // empty')"
fi
CFG="$(firebase apps:sdkconfig WEB "$APP_ID" --project "$P" --json | jq '.result.sdkConfig // .result')"
API_KEY="$(echo "$CFG" | jq -r '.apiKey')"; AUTH_DOMAIN="$(echo "$CFG" | jq -r '.authDomain')"
[ -n "$API_KEY" ] && [ "$API_KEY" != null ] || die "Could not read the web app config"
ok "Web app $APP_ID (authDomain $AUTH_DOMAIN)"

# ---------- 5. Authentication settings (REST, with your gcloud login) ----------
say "5/8 Authentication: email link ON + allowed websites"
TOKEN="$(gcloud auth print-access-token)"
IDT="https://identitytoolkit.googleapis.com/admin/v2/projects/$P/config"
H=(-H "Authorization: Bearer $TOKEN" -H "x-goog-user-project: $P" -H "Content-Type: application/json")
# Turns on Authentication for the project the first time (harmless "already" error if it is on).
curl -s -X POST "https://identitytoolkit.googleapis.com/v2/projects/$P/identityPlatform:initializeAuth" "${H[@]}" -d '{}' >/dev/null
# Email sign-in WITHOUT password (= the emailed one-time link) + every domain the login may run on.
BODY="$(jq -n --arg p "$P" '{signIn:{email:{enabled:true,passwordRequired:false}},
  authorizedDomains:["localhost",($p+".firebaseapp.com"),($p+".web.app"),"vidya-nidan.vercel.app","vidya-nidan.web.app"]}')"
RES="$(curl -s -X PATCH "$IDT?updateMask=signIn.email.enabled,signIn.email.passwordRequired,authorizedDomains" "${H[@]}" -d "$BODY")"
if echo "$RES" | jq -e '.error' >/dev/null 2>&1; then
  warn "Auth settings not saved: $(echo "$RES" | jq -r '.error.message')"
  echo "   Do it by hand: Firebase console → Authentication → Sign-in method → Email/Password ON + Email link ON;"
  echo "   Settings → Authorized domains → add vidya-nidan.vercel.app"
else
  ok "Email link login ON; allowed: vidya-nidan.vercel.app, $P.web.app, $P.firebaseapp.com"
fi
# Is the Google provider already on? (it needs the console click — see the end)
GOOGLE_ON="$(curl -s "https://identitytoolkit.googleapis.com/admin/v2/projects/$P/defaultSupportedIdpConfigs/google.com" "${H[@]}" | jq -r '.enabled // false')"

# ---------- 6. build with the login config ----------
say "6/8 Build frontend (login ON, API → $API)"
( cd frontend && npm ci --no-audit --no-fund >/dev/null && \
  VITE_API_BASE="$API" VITE_FIREBASE_API_KEY="$API_KEY" VITE_FIREBASE_AUTH_DOMAIN="$AUTH_DOMAIN" \
  VITE_FIREBASE_PROJECT_ID="$P" VITE_FIREBASE_APP_ID="$APP_ID" npm run build >/dev/null ) || die "Build failed"
ok "Built"

# ---------- 7. Firebase Hosting ----------
say "7/8 Deploy to Firebase Hosting"
SITE="$(firebase hosting:sites:list --project "$P" --json 2>/dev/null | jq -r '.result.sites[0].name // empty' | sed 's#.*/##')"
if [ -z "$SITE" ]; then
  SITE="$P"   # default site id = project id → https://<project>.web.app
  firebase hosting:sites:create "$SITE" --project "$P" --non-interactive >/dev/null 2>&1 || true
fi
# Same firebase.json, only the site name swapped to this project's site (temporary file, deleted after).
jq --arg s "$SITE" '.hosting.site=$s' firebase.json > firebase.site.json
firebase deploy --config firebase.site.json --only hosting --project "$P" --non-interactive || { rm -f firebase.site.json; die "Hosting deploy failed"; }
rm -f firebase.site.json
ok "Live: https://$SITE.web.app"

# ---------- 8. what is left for you ----------
say "8/8 Check + last steps"
HP="$(curl -s "$API/api/health" | jq -r '.login_project // empty')"
[ "$HP" = "$P" ] && ok "Vercel backend accepts logins from $P" || warn "Vercel backend accepts logins from '${HP:-nothing}', not $P → set FIREBASE_PROJECT_ID below"
cat <<EOF

════════════════════════════════════════════════════════════════════
 App (Firebase):  https://$SITE.web.app
 $( [ "$GOOGLE_ON" = true ] && echo "Google login: already ON ✅" || echo "Google login: OFF → 1 click: https://console.firebase.google.com/project/$P/authentication/providers → Google → Enable → Save" )

 Vercel → edu-tech-2222 → Settings → Environment Variables (then Redeploy),
 so vidya-nidan.vercel.app ALSO gets the login:
   VITE_FIREBASE_API_KEY     = $API_KEY
   VITE_FIREBASE_AUTH_DOMAIN = $AUTH_DOMAIN
   VITE_FIREBASE_PROJECT_ID  = $P
   VITE_FIREBASE_APP_ID      = $APP_ID
   FIREBASE_PROJECT_ID       = $P
 (These are public ids, not secrets.)
════════════════════════════════════════════════════════════════════
EOF
