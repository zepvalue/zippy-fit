#!/usr/bin/env bash
# Inspect the release .aab on disk: what version it is, what key signed it, and which
# backend it points at. Answers "is the file I'm about to upload the one I think it is?"
set -uo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
MOBILE="$ROOT/mobile"
AAB="$MOBILE/android/app/build/outputs/bundle/release/app-release.aab"

bold() { printf '\033[1m%s\033[0m\n' "$1"; }
warn() { printf '\033[33m%s\033[0m\n' "$1"; }
ok()   { printf '\033[32m%s\033[0m\n' "$1"; }
err()  { printf '\033[31m%s\033[0m\n' "$1"; }

if [ ! -f "$AAB" ]; then
  err "No .aab found at:"
  echo "  $AAB"
  echo
  echo "Build one with:  make aab"
  exit 1
fi

bold "Bundle"
echo "  path      $AAB"
echo "  size      $(du -h "$AAB" | cut -f1)"
echo "  built     $(date -r "$AAB" '+%Y-%m-%d %H:%M:%S')"
echo

# The AAB's manifest is protobuf-encoded, so read the version from the Gradle config that
# `expo prebuild` generated for this build rather than guessing at the binary.
GRADLE="$MOBILE/android/app/build.gradle"
BUILT_CODE=$(grep -oE 'versionCode +[0-9]+' "$GRADLE" 2>/dev/null | grep -oE '[0-9]+' | head -1)
BUILT_NAME=$(grep -oE 'versionName +"[^"]+"' "$GRADLE" 2>/dev/null | sed 's/.*"\(.*\)"/\1/' | head -1)
SOURCE_CODE=$(node -e "console.log(require('$MOBILE/app.json').expo.android.versionCode)" 2>/dev/null)

bold "Version"
echo "  in this .aab      versionCode $BUILT_CODE  (versionName $BUILT_NAME)"
echo "  in app.json       versionCode $SOURCE_CODE"
if [ -n "$BUILT_CODE" ] && [ -n "$SOURCE_CODE" ] && [ "$BUILT_CODE" != "$SOURCE_CODE" ]; then
  warn "  ⚠ MISMATCH — app.json was bumped after this .aab was built."
  warn "    Uploading this file uploads versionCode $BUILT_CODE, not $SOURCE_CODE."
  warn "    Run 'make aab' to rebuild."
else
  ok "  ✓ .aab matches app.json"
fi
echo

bold "Signing key"
FPR=$(keytool -printcert -jarfile "$AAB" 2>/dev/null | grep -E '^\s+SHA256:' | head -1 | sed 's/.*SHA256: *//')
echo "  SHA-256   ${FPR:-<could not read>}"
if [ -f "$MOBILE/fastlane/.env" ]; then
  PW=$(grep '^ZIPPYFIT_UPLOAD_STORE_PASSWORD=' "$MOBILE/fastlane/.env" | cut -d= -f2-)
  KS=$(grep '^ZIPPYFIT_UPLOAD_STORE_FILE=' "$MOBILE/fastlane/.env" | cut -d= -f2- | sed "s|^~|$HOME|")
  if [ -f "$KS" ]; then
    # keytool prints "Certificate fingerprint (SHA-256): AA:BB:..." — match the hex run
    # itself rather than the surrounding label, which differs between keytool versions.
    KSF=$(keytool -list -keystore "$KS" -storepass "$PW" 2>/dev/null \
          | grep -oE '([0-9A-F]{2}:){31}[0-9A-F]{2}' | head -1)
    if [ "$KSF" = "$FPR" ]; then
      ok "  ✓ signed with the configured keystore ($KS)"
    else
      warn "  ⚠ does NOT match the keystore in fastlane/.env — rebuild before uploading."
    fi
  fi
fi
echo

bold "Backend baked into the JS bundle"
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT
if unzip -o -q "$AAB" "base/assets/index.android.bundle" -d "$TMP" 2>/dev/null; then
  URLS=$(strings -a "$TMP/base/assets/index.android.bundle" 2>/dev/null \
         | grep -oE 'https://[a-z]+-[a-z]+-[0-9]+\.convex\.cloud' | sort -u)
  EXPECTED=$(grep -h '^EXPO_PUBLIC_CONVEX_URL=' "$MOBILE/.env.production.local" 2>/dev/null \
             | cut -d= -f2- | tr -d '"' | tr -d ' ')
  DEVURL=$(grep -h '^EXPO_PUBLIC_CONVEX_URL=' "$MOBILE/.env.local" 2>/dev/null \
           | cut -d= -f2- | tr -d '"' | tr -d ' ')

  if [ -z "$URLS" ]; then
    warn "  ⚠ no Convex URL found in the bundle"
  fi
  FOUND_EXPECTED=0
  for u in $URLS; do
    if [ -n "$EXPECTED" ] && [ "$u" = "$EXPECTED" ]; then
      ok "  ✓ $u  (production — expected)"
      FOUND_EXPECTED=1
    elif [ -n "$DEVURL" ] && [ "$u" = "$DEVURL" ]; then
      err "  ✗ $u  ← DEV DEPLOYMENT. Do not upload this."
    else
      # convex ships example URLs inside its own library bundle; they are not config.
      echo "    · $u  (placeholder inside a dependency — not your config)"
    fi
  done
  if [ -n "$EXPECTED" ] && [ "$FOUND_EXPECTED" -eq 0 ]; then
    err "  ✗ expected $EXPECTED but it is NOT in the bundle."
  fi
else
  warn "  ⚠ could not read the JS bundle from the .aab"
fi
echo
echo "Upload this file in Play Console → Test and release → Internal testing:"
echo "  $AAB"
