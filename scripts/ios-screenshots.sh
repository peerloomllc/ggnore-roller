#!/usr/bin/env bash
# Store screenshots on the iPhone Simulator, from screenshot mode (scene() in
# src/table/main.js). Run from Linux: builds and installs with
# scripts/build-ios-sim.sh, then on the Mac Mini launches the app with
# -ggnoreScene N for each scene (a ggnoreroller:// link would ask "Open in
# GGNORE Roller?" first), captures it with `xcrun simctl io screenshot`
# and copies the PNGs back here. From PearNote's.
#
# Usage: scripts/ios-screenshots.sh
#   SKIP_BUILD=1   use the build already on the Simulator
#   SIM_NAME=...   Simulator to use (default PearCare-iOS27, an iPhone 17 Pro
#                  Max, the 6.9" size the App Store asks for)
#
# Output: metadata/ios/screenshots/iPhone-17-Pro-Max/scene-N.png
# Afterwards reset the Simulator if nothing else needs it:
#   ssh tims-mac-mini.local xcrun simctl erase PearCare-iOS27

set -euo pipefail
REPO_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
MAC_MINI="${MAC_MINI:-Tims-Mac-mini.local}"
SIM_NAME="${SIM_NAME:-PearCare-iOS27}"
BUNDLE_ID=com.peerloom.ggnoreroller
OUT="$REPO_ROOT/metadata/ios/screenshots/iPhone-17-Pro-Max"
REMOTE_OUT=/tmp/ggnore-roller-screenshots

if [ "${SKIP_BUILD:-0}" != "1" ]; then
  SIM_NAME="$SIM_NAME" "$REPO_ROOT/scripts/build-ios-sim.sh"
fi

ssh "$MAC_MINI" "bash -lc '
  set -euo pipefail
  SIM=\"$SIM_NAME\"
  xcrun simctl boot \"\$SIM\" 2>/dev/null || true
  xcrun simctl bootstatus \"\$SIM\" -b >/dev/null
  trap \"xcrun simctl status_bar \\\"\$SIM\\\" clear\" EXIT
  rm -rf $REMOTE_OUT && mkdir -p $REMOTE_OUT
  xcrun simctl status_bar \"\$SIM\" override --time 9:41 --dataNetwork wifi --wifiMode active --wifiBars 3 --cellularMode active --cellularBars 4 --batteryState charged --batteryLevel 100
  for n in 1 2 3 4 5 6; do
    echo \"==> scene \$n\"
    xcrun simctl terminate \"\$SIM\" $BUNDLE_ID 2>/dev/null || true
    xcrun simctl launch \"\$SIM\" $BUNDLE_ID -ggnoreScene \$n >/dev/null
    sleep ${SCENE_WAIT:-10}
    xcrun simctl io \"\$SIM\" screenshot $REMOTE_OUT/scene-\$n.png >/dev/null 2>&1
  done
  xcrun simctl terminate \"\$SIM\" $BUNDLE_ID 2>/dev/null || true
'"

mkdir -p "$OUT"
scp -q "$MAC_MINI:$REMOTE_OUT/scene-*.png" "$OUT/"
echo "==> Done: $OUT"
ls "$OUT"
