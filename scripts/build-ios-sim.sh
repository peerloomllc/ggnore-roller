#!/usr/bin/env bash
# Build GGNORE Roller for the iPhone Simulator on the Mac Mini and launch it.
# Suite rule 7: iOS testing starts on a Simulator.
#
# Syncs this repo to ~/peerloomllc/ggnore-roller-build on the Mac, installs,
# builds the dice table page, runs expo prebuild and CocoaPods, builds a
# Release Simulator app without signing, then boots the simulator (an
# existing one is reused, rule 20), installs and launches it.
#
# Usage: scripts/build-ios-sim.sh        SIM_NAME picks the simulator.
set -euo pipefail
MAC="${MAC_MINI_HOST:-Tims-Mac-mini.local}"
REMOTE="peerloomllc/ggnore-roller-build"
SIM="${SIM_NAME:-PearOfficeBench}"
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

ssh -o BatchMode=yes -o ConnectTimeout=6 "$MAC" exit || { echo "cannot reach $MAC" >&2; exit 1; }
ssh -o BatchMode=yes "$MAC" "mkdir -p ~/$REMOTE"

echo "==> sync source"
rsync -a --delete --rsync-path=/opt/homebrew/bin/rsync --exclude node_modules --exclude .git --exclude /ios --exclude /android \
  --exclude /research --exclude /build "$ROOT/" "$MAC:$REMOTE/"

echo "==> install, build page, prebuild, pods, build (Simulator)"
ssh -o BatchMode=yes "$MAC" "zsh -lc 'set -e -o pipefail
  export LANG=en_US.UTF-8 LC_ALL=en_US.UTF-8
  cd ~/$REMOTE && npm install --no-audit --no-fund --silent
  npm run build:table >/dev/null
  npx expo prebuild --platform ios --no-install >/dev/null
  (cd ios && pod install >/dev/null)
  xcodebuild -workspace ios/GGNORERoller.xcworkspace -scheme GGNORERoller -configuration Release \\
    -destination \"generic/platform=iOS Simulator\" -sdk iphonesimulator -derivedDataPath build/ios-sim \\
    CODE_SIGNING_ALLOWED=NO 2>&1 | tail -3
'"

echo "==> boot $SIM, install, launch"
ssh -o BatchMode=yes "$MAC" "zsh -lc 'set -e
  APP=\$(ls -d ~/$REMOTE/build/ios-sim/Build/Products/Release-iphonesimulator/GGNORERoller.app)
  UDID=\$(xcrun simctl list devices available | grep -E \"^ *$SIM \\\\(\" | head -1 | sed -E \"s/.*\\\\(([0-9A-Fa-f-]{36})\\\\).*/\\\\1/\")
  xcrun simctl boot \"\$UDID\" 2>/dev/null || true
  xcrun simctl bootstatus \"\$UDID\" -b >/dev/null
  xcrun simctl install \"\$UDID\" \"\$APP\"
  xcrun simctl launch \"\$UDID\" com.peerloom.ggnoreroller
  echo \"launched on \$UDID\"
'"
