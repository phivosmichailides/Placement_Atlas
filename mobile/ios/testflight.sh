#!/usr/bin/env bash
# Packs the iPhone app and sends it to TestFlight. Runs on a Mac, normally from the "Send to TestFlight" workflow.
#   testflight.sh check     check the four secrets, without contacting Apple
#   testflight.sh archive   pack it, unsigned, and check it. Needs no Apple account
#   testflight.sh upload    sign that package with Apple and upload it
set -euo pipefail
cd "$(dirname "$0")/App"
OUT="${OUT:-$PWD/build/testflight}" ARCHIVE_NAME=PlacementAtlas.xcarchive
BUNDLE=uk.co.placementatlas.app
VERSION=$(node -p "require('../../package.json').version")
stop() { echo "::error::$*"; exit 1; }

archive() {
  mkdir -p "$OUT"
  # Signing happens at upload. Signing here as well would add a new development certificate to the account on every run.
  xcodebuild -project App.xcodeproj -scheme App -configuration Release -destination 'generic/platform=iOS' -archivePath "$OUT/$ARCHIVE_NAME" \
    MARKETING_VERSION="$VERSION" CURRENT_PROJECT_VERSION="${BUILD_NUMBER:-1}" CODE_SIGNING_ALLOWED=NO -quiet archive
  local app="$OUT/$ARCHIVE_NAME/Products/Applications/App.app"
  get() { /usr/libexec/PlistBuddy -c "Print :$1" "$app/Info.plist"; }
  [ "$(get CFBundleIdentifier)" = "$BUNDLE" ] || stop "Wrong app ID in the package."
  [ "$(get CFBundleShortVersionString)" = "$VERSION" ] || stop "Wrong version in the package."
  [ "$(get CFBundleVersion)" = "${BUILD_NUMBER:-1}" ] || stop "Wrong build number in the package."
  for f in PrivacyInfo.xcprivacy Assets.car public/index.html public/atlas-app.js public/data/oriel-2026.part-01.txt; do [ -s "$app/$f" ] || stop "$f is missing from the package."; done
  [ ! -e "$app/public/sw.js" ] || stop "Website-only files are in the package."
  [ "$(lipo -archs "$app/App")" = arm64 ] || stop "The package is not built for iPhones."
  echo "Packed $VERSION ($(get CFBundleVersion)), $(du -sh "$app" | cut -f1 | tr -d ' ')"
}

check() {
  local missing=() name
  for name in APPLE_TEAM_ID APP_STORE_KEY_ID APP_STORE_ISSUER_ID APP_STORE_KEY; do [ -n "${!name:-}" ] || missing+=("$name"); done
  [ ${#missing[@]} = 0 ] || stop "Missing GitHub secrets: ${missing[*]}. See mobile/README.md."
  [[ "$APPLE_TEAM_ID" =~ ^[A-Z0-9]{10}$ ]] || stop "APPLE_TEAM_ID should be 10 letters and numbers."
  [[ "$APP_STORE_KEY_ID" =~ ^[A-Z0-9]{8,14}$ ]] || stop "APP_STORE_KEY_ID should be the short Key ID."
  [[ "$APP_STORE_ISSUER_ID" =~ ^[0-9a-fA-F-]{36}$ ]] || stop "APP_STORE_ISSUER_ID should be the long ID with dashes."
  # Rebuild the key from its letters, so lost first and last lines or line breaks don't matter.
  local body=${APP_STORE_KEY#*BEGIN PRIVATE KEY}; body=${body%%END PRIVATE KEY*}; body=${body//\\n/}
  KEY_TEXT="-----BEGIN PRIVATE KEY-----
$(printf %s "$body" | tr -cd 'A-Za-z0-9+/=' | fold -w 64)
-----END PRIVATE KEY-----"
  printf '%s\n' "$KEY_TEXT" | openssl pkey -noout >/dev/null 2>&1 || stop "APP_STORE_KEY is not a working key. $(describe) Save the whole text of the .p8 file."
  echo "All four secrets look right."
}

# Says what was saved instead of the key, without showing any of it: these logs are public.
describe() {
  local has_begin=no has_end=no
  [[ "$APP_STORE_KEY" != *"BEGIN PRIVATE KEY"* ]] || has_begin=yes
  [[ "$APP_STORE_KEY" != *"END PRIVATE KEY"* ]] || has_end=yes
  case "$APP_STORE_KEY" in
    *pbcopy*) echo "It is the Terminal command, not the key." ;;
    *COPIED*|*"NOT FOUND"*) echo "It is the message Terminal showed, not the key." ;;
    '{\rtf'*) echo "It is a formatted document, not plain text." ;;
    "$APP_STORE_KEY_ID"|"$APP_STORE_ISSUER_ID"|"$APPLE_TEAM_ID") echo "It is one of the three IDs, not the key." ;;
    *AuthKey*|*.p8*) echo "It is the name of the file, not the text inside it." ;;
    *) echo "It has ${#APP_STORE_KEY} characters; a key has about 250. BEGIN line: $has_begin. END line: $has_end." ;;
  esac
}

upload() {
  check
  # altool only looks for the key in this folder, under this name.
  export API_PRIVATE_KEYS_DIR; API_PRIVATE_KEYS_DIR=$(mktemp -d); trap 'rm -rf "$API_PRIVATE_KEYS_DIR"' EXIT
  local key="$API_PRIVATE_KEYS_DIR/AuthKey_$APP_STORE_KEY_ID.p8"; (umask 077; printf '%s\n' "$KEY_TEXT" > "$key")
  cat > "$OUT/export.plist" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>method</key><string>app-store-connect</string>
  <key>destination</key><string>export</string>
  <key>signingStyle</key><string>automatic</string>
  <key>teamID</key><string>$APPLE_TEAM_ID</string>
  <key>manageAppVersionAndBuildNumber</key><false/>
</dict></plist>
PLIST
  xcodebuild -exportArchive -archivePath "$OUT/$ARCHIVE_NAME" -exportPath "$OUT/export" -exportOptionsPlist "$OUT/export.plist" \
    -allowProvisioningUpdates -authenticationKeyPath "$key" -authenticationKeyID "$APP_STORE_KEY_ID" -authenticationKeyIssuerID "$APP_STORE_ISSUER_ID"
  xcrun altool --upload-app --type ios --file "$OUT"/export/*.ipa --apiKey "$APP_STORE_KEY_ID" --apiIssuer "$APP_STORE_ISSUER_ID"
  echo "Sent $VERSION to TestFlight. Apple usually needs a few minutes before it can be installed."
}

case "${1:-}" in check) check ;; archive) archive ;; upload) upload ;; *) echo "Use: testflight.sh check | archive | upload"; exit 2 ;; esac
