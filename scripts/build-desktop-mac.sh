#!/usr/bin/env bash
# Build the Mac desktop app (dmg and zip, Apple silicon, unsigned) on the Mac
# Mini and copy them back to desktop/dist.
set -euo pipefail
MAC="${MAC_MINI_HOST:-Tims-Mac-mini.local}"
REMOTE="peerloomllc/ggnore-roller-desktop"
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

echo "==> sync source"
ssh -o BatchMode=yes "$MAC" "mkdir -p ~/$REMOTE"
rsync -a --delete --rsync-path=/opt/homebrew/bin/rsync --exclude node_modules --exclude .git --exclude /ios --exclude /android \
  --exclude /research --exclude /build --exclude /desktop/dist --exclude /desktop/stage "$ROOT/" "$MAC:$REMOTE/"

echo "==> install and build on the Mac"
ssh -o BatchMode=yes "$MAC" "zsh -lc 'set -e; cd ~/$REMOTE && npm ci --no-audit --no-fund --silent && node scripts/dist-desktop.mjs mac'"

echo "==> copy back"
mkdir -p "$ROOT/desktop/dist"
scp -q "$MAC:$REMOTE/desktop/dist/*.dmg" "$MAC:$REMOTE/desktop/dist/*.zip" "$ROOT/desktop/dist/"
ls "$ROOT/desktop/dist" | grep -E '\.(dmg|zip)$'
