#!/bin/zsh
# Bygger Snösvängen för iOS-simulatorn, installerar och startar appen.
#   ./scripts/ios-sim.sh                 vanligt bygge
#   VITE_BENCH=1 ./scripts/ios-sim.sh    mätbygge: bilen kör själv och bildfrekvensen syns
#   SIM=<udid eller namn> ./scripts/ios-sim.sh   annan simulator än den som är igång
set -euo pipefail
cd "$(dirname "$0")/.."
SIM=${SIM:-booted}
APP="src-tauri/gen/apple/build/arm64-sim/Snosvangen.app"
# Tauri döper om appen på slutet och klarar inte att den redan finns
rm -rf src-tauri/gen/apple/build/arm64-sim src-tauri/gen/apple/build/snosvangen_iOS.xcarchive
npx tauri ios build --debug --target aarch64-sim
xcrun simctl terminate "$SIM" se.criteroconsulting.snosvangen 2>/dev/null || true
xcrun simctl install "$SIM" "$APP"
xcrun simctl launch "$SIM" se.criteroconsulting.snosvangen
