#!/usr/bin/env zsh
# Runs ON the Mac Mini (called by scripts/build-desktop-mac.sh): install and
# build the desktop app with scripts/dist-desktop.mjs, and with SIGN=1 sign
# and notarize it from the build keychain. From PearNote.
#   ARCH=arm64|x64  SIGN=0|1  NOTARY_PROFILE=<notarytool profile>
set -e
export LANG=en_US.UTF-8 LC_ALL=en_US.UTF-8
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
ARCH="${ARCH:-arm64}"
KC="$HOME/Library/Keychains/buildkey.keychain-db"

cd "$ROOT" && npm ci --no-audit --no-fund --silent
rm -rf desktop/dist
if [ "${SIGN:-0}" = "1" ]; then
  security unlock-keychain -p "" "$KC"
  security list-keychains -s "$KC" "$HOME/Library/Keychains/login.keychain-db" /Library/Keychains/System.keychain
  security set-key-partition-list -S apple-tool:,apple:,codesign: -s -k "" "$KC" >/dev/null 2>&1 || true
  SIGN=1 CSC_KEYCHAIN="$KC" CSC_NAME="Timothy Hudgins (G79ALD29NA)" \
  APPLE_KEYCHAIN_PROFILE="${NOTARY_PROFILE:-pearcircle-seeder-notary}" APPLE_KEYCHAIN="$KC" \
    node scripts/dist-desktop.mjs mac "$ARCH"
  APPDIR=$([ "$ARCH" = "arm64" ] && echo mac-arm64 || echo mac)
  codesign --verify --deep --strict "desktop/dist/$APPDIR/GGNORE Roller.app" && echo "codesign ok"
  xcrun stapler validate "desktop/dist/$APPDIR/GGNORE Roller.app"
  spctl -a -vv "desktop/dist/$APPDIR/GGNORE Roller.app" 2>&1 | head -3
else
  CSC_IDENTITY_AUTO_DISCOVERY=false node scripts/dist-desktop.mjs mac "$ARCH"
fi
