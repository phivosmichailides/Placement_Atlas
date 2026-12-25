#!/usr/bin/env bash
# Packs the Android app for Google Play. Runs on Linux, normally from the "Pack for Google Play" workflow.
#   play.sh check    check the upload key
#   play.sh bundle   pack the app, sign it with the upload key, and check it
# UPLOAD_KEY is the text of upload-key.pem: a private key and its certificate. Google holds the key that signs what people install.
set -euo pipefail
cd "$(dirname "$0")"
OUT="${OUT:-$PWD/app/build/play}" BUILD_NUMBER="${BUILD_NUMBER:-1}"
VERSION=$(node -p "require('../package.json').version")
stop() { echo "::error::$*"; exit 1; }

# Rebuilds one part of the key file from its letters, so lost line breaks don't matter.
part() {
  local body=$UPLOAD_KEY
  [[ "$body" == *"BEGIN $1-"*"END $1-"* ]] || return 1
  body=${body#*BEGIN $1-}; body=${body%%END $1-*}; body=${body//\\n/}
  printf -- '-----BEGIN %s-----\n%s\n-----END %s-----\n' "$1" "$(printf %s "$body" | tr -cd 'A-Za-z0-9+/=' | fold -w 64)" "$1"
}

check() {
  [ -n "${UPLOAD_KEY:-}" ] || stop "Missing GitHub secret: ANDROID_UPLOAD_KEY. See mobile/README.md."
  KEY=$(part 'PRIVATE KEY') || stop "ANDROID_UPLOAD_KEY has no complete private key in it. Save the whole text of upload-key.pem."
  CERT=$(part CERTIFICATE) || stop "ANDROID_UPLOAD_KEY has no complete certificate in it. Save the whole text of upload-key.pem."
  local a b
  a=$(openssl pkey -pubout <<<"$KEY" 2>/dev/null) || stop "The private key in ANDROID_UPLOAD_KEY is damaged."
  b=$(openssl x509 -pubkey -noout <<<"$CERT" 2>/dev/null) || stop "The certificate in ANDROID_UPLOAD_KEY is damaged."
  [ "$a" = "$b" ] || stop "The private key and certificate in ANDROID_UPLOAD_KEY don't belong together."
  echo "The upload key looks right."
}

bundle() {
  check
  ./gradlew bundleRelease --no-daemon -q -PbuildNumber="$BUILD_NUMBER"
  local built=app/build/outputs/bundle/release/app-release.aab signed="$OUT/placement-atlas-$VERSION-$BUILD_NUMBER.aab" manifest list tmp
  tmp=$(mktemp -d); trap "rm -rf '$tmp'" EXIT
  export STORE_PASS; STORE_PASS=$(openssl rand -hex 16); mkdir -p "$OUT"
  (umask 077; printf '%s\n%s\n' "$KEY" "$CERT" | openssl pkcs12 -export -name upload -passout env:STORE_PASS -out "$tmp/upload.p12")
  jarsigner -keystore "$tmp/upload.p12" -storetype PKCS12 -storepass:env STORE_PASS -sigalg SHA256withRSA -digestalg SHA-256 -signedjar "$signed" "$built" upload >/dev/null
  local verified; verified=$(jarsigner -verify "$signed"); grep -q '^jar verified' <<<"$verified" || stop "The package is not signed."
  manifest=$(find app/build/intermediates/merged_manifest*/release -name AndroidManifest.xml | head -1)
  for want in 'package="uk.co.placementatlas.app"' "android:versionCode=\"$BUILD_NUMBER\"" "android:versionName=\"$VERSION\""; do grep -qF "$want" "$manifest" || stop "The package should say $want."; done
  ! grep -q 'android:debuggable="true"' "$manifest" || stop "This is a test build."
  list=$(unzip -Z1 "$signed")
  for f in index.html atlas-app.js data/oriel-2026.part-01.txt; do grep -qx "base/assets/public/$f" <<<"$list" || stop "$f is missing from the package."; done
  ! grep -qx base/assets/public/sw.js <<<"$list" || stop "Website-only files are in the package."
  echo "Permissions:"; grep -o 'uses-permission android:name="[^"]*"' "$manifest" | cut -d'"' -f2 | sort
  echo "Packed $VERSION ($BUILD_NUMBER), $(du -h "$signed" | cut -f1)"
}

case "${1:-}" in check) check ;; bundle) bundle ;; *) echo "Use: play.sh check | bundle"; exit 2 ;; esac
