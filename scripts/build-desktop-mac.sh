#!/usr/bin/env bash
# Build the Mac desktop app (dmg and zip) on the Mac Mini and copy them back
# to desktop/dist. Each chip builds in its own folder there, so both can run
# at the same time.
#
# Usage: scripts/build-desktop-mac.sh [arm64|x64]     (default arm64)
#
# Unsigned unless SIGN=1. With SIGN=1 it signs with the Developer ID
# Application certificate and notarizes with a notarytool profile, both in
# the Mac's build keychain (scripts/mac-build-desktop.sh). NOTARY_PROFILE
# picks the profile.
set -euo pipefail
ARCH="${1:-arm64}"
case "$ARCH" in arm64|x64) ;; *) echo "usage: $0 [arm64|x64]" >&2; exit 1 ;; esac
MAC="${MAC_MINI_HOST:-Tims-Mac-mini.local}"
SUFFIX=""; [ "$ARCH" = "x64" ] && SUFFIX="-x64"
REMOTE="peerloomllc/ggnore-roller-desktop$SUFFIX"
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

echo "==> sync source"
ssh -o BatchMode=yes "$MAC" "mkdir -p ~/$REMOTE"
rsync -a --delete --rsync-path=/opt/homebrew/bin/rsync --exclude node_modules --exclude .git --exclude /ios --exclude /android \
  --exclude /research --exclude /build --exclude /dist --exclude /desktop/dist --exclude /desktop/stage "$ROOT/" "$MAC:$REMOTE/"

echo "==> install and build on the Mac ($ARCH, SIGN=${SIGN:-0})"
ssh -o BatchMode=yes "$MAC" "zsh -lc 'cd ~/$REMOTE && ARCH=$ARCH SIGN=${SIGN:-0} NOTARY_PROFILE=${NOTARY_PROFILE:-pearcircle-seeder-notary} ./scripts/mac-build-desktop.sh'"

echo "==> copy back"
mkdir -p "$ROOT/desktop/dist"
scp -q "$MAC:$REMOTE/desktop/dist/*.dmg" "$MAC:$REMOTE/desktop/dist/*.zip" "$ROOT/desktop/dist/"
ls "$ROOT/desktop/dist" | grep -E "mac-$ARCH\.(dmg|zip)$"
