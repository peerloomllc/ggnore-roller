#!/usr/bin/env bash
# Store screenshots on an Android emulator, from screenshot mode (scene() in
# src/table/main.js): each scene opens from a ggnoreroller://scene/N link,
# which only a debug build takes, with a tidy status bar (9:41, full battery
# and signal, no notification icons) and is captured with screencap. From
# PearNote's.
#
# Usage: scripts/android-screenshots.sh [serial]
#   serial        an emulator (default: the first one adb lists)
#   SKIP_BUILD=1  use the debug build already installed
#
# Boot an emulator first: ../pearlist/scripts/emu.sh Pixel_8a
# Screenshot mode saves nothing, so the install's own settings are not touched.
#
# Output: metadata/android/screenshots/<avd>/scene-N.png, plus 2:1 copies
# for Google Play in metadata/android/screenshots/<avd>_Play/

set -euo pipefail
REPO_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
SERIAL="${1:-$(adb devices | awk '/^emulator-[0-9]+\tdevice$/ {print $1; exit}')}"
[ -n "$SERIAL" ] || { echo "error: no emulator found; boot one with ../pearlist/scripts/emu.sh Pixel_8a" >&2; exit 1; }
PKG=com.peerloom.ggnoreroller.debug
ADB=(adb -s "$SERIAL")

if [ "${SKIP_BUILD:-0}" != "1" ]; then
  (cd "$REPO_ROOT" && npm run build:table >/dev/null && npx expo prebuild --platform android --no-install >/dev/null)
  (cd "$REPO_ROOT/android" && ./gradlew assembleDebug -PreactNativeArchitectures=x86_64 -q)
  "${ADB[@]}" install -r "$REPO_ROOT/android/app/build/outputs/apk/debug/app-debug.apk" >/dev/null
fi
"${ADB[@]}" shell pm path "$PKG" >/dev/null || { echo "error: $PKG is not installed on $SERIAL" >&2; exit 1; }

AVD=$("${ADB[@]}" emu avd name 2>/dev/null | head -1 | tr -d '\r')
OUT="$REPO_ROOT/metadata/android/screenshots/${AVD:-$SERIAL}"
mkdir -p "$OUT"

demo () { "${ADB[@]}" shell am broadcast -a com.android.systemui.demo -e command "$@" >/dev/null; }
cleanup () {
  "${ADB[@]}" shell am force-stop "$PKG" >/dev/null 2>&1 || true
  demo exit >/dev/null 2>&1 || true
}
trap cleanup EXIT

"${ADB[@]}" shell settings put global sysui_demo_allowed 1 >/dev/null
demo enter
demo clock -e hhmm 0941
demo battery -e level 100 -e plugged false
demo network -e wifi show -e level 4
demo network -e mobile hide
demo notifications -e visible false

for n in 1 2 3 4 5 6; do
  echo "==> scene $n"
  "${ADB[@]}" shell am force-stop "$PKG"
  "${ADB[@]}" shell am start -n "$PKG/com.peerloom.ggnoreroller.MainActivity" -a android.intent.action.VIEW -d "ggnoreroller://scene/$n" >/dev/null
  sleep "${SCENE_WAIT:-9}"
  "${ADB[@]}" exec-out screencap -p > "$OUT/scene-$n.png"
done

# Google Play refuses screenshots more than twice as tall as wide, and phone
# screens are taller than that, so Play gets a copy widened to exactly 2:1 with
# the app's background color at the sides.
PLAY="${OUT}_Play"
mkdir -p "$PLAY"
for f in "$OUT"/scene-*.png; do
  h=$(magick identify -format %h "$f")
  w=$(magick identify -format %w "$f")
  [ $((h)) -gt $((2 * w)) ] && w=$(( (h + 1) / 2 ))
  magick "$f" -background '#10251a' -gravity center -extent "${w}x${h}" "$PLAY/$(basename "$f")"
done

echo "==> Done: $OUT (Play copies in $PLAY)"
ls "$OUT"
