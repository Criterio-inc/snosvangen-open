#!/bin/zsh
# Bygger Snösvängen för App Store och laddar upp till TestFlight.
# Förutsätter: Xcode inloggat på Pärs Apple-konto (team WL6ZD4WW5B) och att appen
# finns i App Store Connect med bundle-id se.criteroconsulting.snosvangen.
#
#   ./scripts/testflight.sh            bygg + ladda upp
#   ./scripts/testflight.sh --bara-ipa bygg och exportera .ipa lokalt, ingen uppladdning
#
# Höj bundle.iOS.bundleVersion i src-tauri/tauri.conf.json före varje ny
# uppladdning, annars avvisar Apple bygget som dublett.
set -euo pipefail
cd "$(dirname "$0")/.."
BUILD=src-tauri/gen/apple/build
# Tauri döper om appen på slutet och klarar inte att den redan finns
rm -rf $BUILD/arm64 $BUILD/snosvangen_iOS.xcarchive $BUILD/upload
npm test | tail -1
npx tauri ios build --target aarch64 --export-method app-store-connect | grep -E "error|Finished|\.ipa" || true
[ -f $BUILD/arm64/Snosvangen.ipa ] || { echo "Bygget misslyckades"; exit 1; }
echo "Bygge $(/usr/libexec/PlistBuddy -c 'Print :ApplicationProperties:CFBundleVersion' $BUILD/snosvangen_iOS.xcarchive/Info.plist), $(du -h $BUILD/arm64/Snosvangen.ipa | cut -f1)"
[ "${1:-}" = "--bara-ipa" ] && exit 0
PLIST=$(mktemp -t snosvangen-upload).plist
cat > "$PLIST" <<PL
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>method</key><string>app-store-connect</string>
  <key>destination</key><string>upload</string>
  <key>teamID</key><string>WL6ZD4WW5B</string>
  <key>signingStyle</key><string>automatic</string>
</dict></plist>
PL
xcodebuild -exportArchive -archivePath $BUILD/snosvangen_iOS.xcarchive -exportOptionsPlist "$PLIST" \
  -exportPath $BUILD/upload -allowProvisioningUpdates | grep -E "error|EXPORT|Upload|upload"
echo "Klart. Bygget dyker upp under TestFlight i App Store Connect efter några minuter."
