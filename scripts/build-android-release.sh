#!/usr/bin/env bash
# Build the signed Android release: an arm64 APK (Zapstore, GitHub) and an
# app bundle (Google Play), into dist/android/. Signed with the
# 'ggnoreroller' key in the shared keystore; the credentials come from
# scripts/.env (KEYSTORE_FILE, KEYSTORE_PASSWORD, KEY_ALIAS, KEY_PASSWORD;
# gitignored), read by plugins/with-android-release-signing.js. From PearNote.
#
# Usage: scripts/build-android-release.sh
# The version is app.json's: scripts/release.sh sets it first.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."
[ -f scripts/.env ] || { echo "no scripts/.env with the signing credentials" >&2; exit 1; }
set -a; . scripts/.env; set +a
VERSION=$(node -p "require('./app.json').expo.version")
CODE=$(node -p "require('./app.json').expo.android.versionCode")
npm run build:table
# Every time: the signing config lives in the generated build.gradle.
# PREBUILT=1: scripts/release.sh ran it already (its step 2).
[ "${PREBUILT:-0}" = 1 ] || CI=1 npx expo prebuild --platform android --clean --no-install
# About > Licenses must cover every library in the app (scripts/licenses).
(cd android && ./gradlew -q :app:dependencies --configuration releaseRuntimeClasspath) | node scripts/notices.mjs
(cd android && ./gradlew assembleRelease bundleRelease -PreactNativeArchitectures=arm64-v8a)
OUT=dist/android
APK="$OUT/ggnore-roller-$VERSION.apk"
AAB="$OUT/ggnore-roller-$VERSION.aab"
mkdir -p "$OUT"
cp android/app/build/outputs/apk/release/app-release.apk "$APK"
cp android/app/build/outputs/bundle/release/app-release.aab "$AAB"

# Refuse a build signed with anything but the ggnoreroller key (the plugin
# falls back to the debug key when the credentials are missing). The key's
# SHA-256 fingerprint is read from the keystore, then compared with the
# certificate in the APK and in the bundle.
_fp() { tr -d ':[:space:]' | tr 'a-f' 'A-F'; }
KEY_FP=$(keytool -list -keystore "$KEYSTORE_FILE" -storepass:env KEYSTORE_PASSWORD -alias "$KEY_ALIAS" -v 2>/dev/null \
  | sed -n 's/^[[:space:]]*SHA256: *//p' | head -1 | _fp)
[ -n "$KEY_FP" ] || { echo "could not read the $KEY_ALIAS key from the keystore" >&2; exit 1; }
APKSIGNER=$(ls -d "${ANDROID_HOME:-$HOME/Android/Sdk}"/build-tools/*/apksigner | sort -V | tail -1)
APK_FP=$("$APKSIGNER" verify --print-certs "$APK" | sed -n 's/^Signer #1 certificate SHA-256 digest: *//p' | _fp)
[ "$APK_FP" = "$KEY_FP" ] || { echo "the APK is not signed with the $KEY_ALIAS key" >&2; exit 1; }
jarsigner -verify "$AAB" >/dev/null || { echo "the bundle is not signed" >&2; exit 1; }
AAB_FP=$(keytool -printcert -jarfile "$AAB" | sed -n 's/^[[:space:]]*SHA256: *//p' | head -1 | _fp)
[ "$AAB_FP" = "$KEY_FP" ] || { echo "the bundle is not signed with the $KEY_ALIAS key" >&2; exit 1; }
ls -la "$OUT"/ggnore-roller-"$VERSION".*
echo "built $VERSION ($CODE), signed with the $KEY_ALIAS key"
