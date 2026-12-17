#!/usr/bin/env bash
# Build GGNORE Roller for the iPhone plugged into the Mac Mini, signed for
# development, and install it (suite rule 7: the real phone, for what the
# Simulator cannot show, such as sound).
#
# The Mac's Xcode has no account signed in, so signing uses the App Store
# Connect key (its .p8 is in ~/.appstoreconnect/private_keys on the Mac):
#   ASC_KEY_ID=... ASC_ISSUER_ID=... scripts/ios-dev-install.sh
set -euo pipefail
MAC="${MAC_MINI_HOST:-Tims-Mac-mini.local}"
REMOTE="peerloomllc/ggnore-roller-build"
DEVICE="${DEVICE:-00008030-0009714C2613402E}" # the iPhone SE
TEAM_ID="${TEAM_ID:-G79ALD29NA}"
KEYCHAIN="~/Library/Keychains/buildkey.keychain"
ARCHIVE=/tmp/GGNORERoller.xcarchive
EXPORT=/tmp/GGNORERoller-dev
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

if [ -z "${ASC_KEY_ID:-}" ] || [ -z "${ASC_ISSUER_ID:-}" ]; then
  echo "Set ASC_KEY_ID and ASC_ISSUER_ID (the App Store Connect key) first." >&2
  exit 1
fi
AUTH="-authenticationKeyPath ~/.appstoreconnect/private_keys/AuthKey_${ASC_KEY_ID}.p8 -authenticationKeyID ${ASC_KEY_ID} -authenticationKeyIssuerID ${ASC_ISSUER_ID}"

echo "==> sync source"
ssh -o BatchMode=yes "$MAC" "mkdir -p ~/$REMOTE"
rsync -a --delete --rsync-path=/opt/homebrew/bin/rsync --exclude node_modules --exclude .git --exclude /ios --exclude /android \
  --exclude /research --exclude /build "$ROOT/" "$MAC:$REMOTE/"

echo "==> install, build page, prebuild, pods"
ssh -o BatchMode=yes "$MAC" "zsh -lc 'set -e
  export LANG=en_US.UTF-8 LC_ALL=en_US.UTF-8
  cd ~/$REMOTE && npm install --no-audit --no-fund --silent
  npm run build:table >/dev/null
  npx expo prebuild --platform ios --no-install >/dev/null
  (cd ios && pod install >/dev/null)
'"

echo "==> archive and export a development IPA"
ssh -o BatchMode=yes "$MAC" "bash -lc '
  set -euo pipefail
  cd ~/$REMOTE/ios
  security unlock-keychain -p \"\" $KEYCHAIN
  security list-keychains -s $KEYCHAIN ~/Library/Keychains/login.keychain-db /Library/Keychains/System.keychain
  security set-key-partition-list -S apple-tool:,apple:,codesign: -s -k \"\" $KEYCHAIN >/dev/null 2>&1 || true
  XCODE_PATH=\$(printf %s \"\$PATH\" | sed \"s|/opt/homebrew/bin:||g; s|:/opt/homebrew/bin||g\")
  rm -rf $ARCHIVE $EXPORT
  PATH=\"\$XCODE_PATH\" xcodebuild -workspace GGNORERoller.xcworkspace -scheme GGNORERoller \
    -configuration Release -destination generic/platform=iOS -archivePath $ARCHIVE \
    DEVELOPMENT_TEAM=$TEAM_ID CODE_SIGN_STYLE=Automatic -allowProvisioningUpdates $AUTH \
    archive 2>&1 | grep -E \"^error:|ARCHIVE FAILED|ARCHIVE SUCCEEDED\" || true
  test -d $ARCHIVE
  printf \"%s\" \"<?xml version=\\\"1.0\\\" encoding=\\\"UTF-8\\\"?><plist version=\\\"1.0\\\"><dict><key>method</key><string>development</string><key>teamID</key><string>$TEAM_ID</string><key>signingStyle</key><string>automatic</string></dict></plist>\" > /tmp/GGNOREExportDev.plist
  PATH=\"\$XCODE_PATH\" xcodebuild -exportArchive -archivePath $ARCHIVE -exportPath $EXPORT \
    -exportOptionsPlist /tmp/GGNOREExportDev.plist -allowProvisioningUpdates $AUTH \
    OTHER_CODE_SIGN_FLAGS=\"--keychain $KEYCHAIN\" 2>&1 | tail -2
  test -f $EXPORT/GGNORERoller.ipa
'"

echo "==> install on the iPhone ($DEVICE)"
ssh -o BatchMode=yes "$MAC" "xcrun devicectl device install app --device $DEVICE $EXPORT/GGNORERoller.ipa 2>&1 | tail -3"
echo "==> done"
