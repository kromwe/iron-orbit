#!/usr/bin/env bash
set -euo pipefail

root="$(cd "$(dirname "$0")/.." && pwd)"
out="$(mkdir -p "${1:-$root/dist/steam-deck}" && cd "${1:-$root/dist/steam-deck}" && pwd)"
version=45.6.1
checksum=c0970f342bf3d1483195437015f1bb0d319478f6c3d210d538ed21e4222f6a3c
archive="electron-v$version-linux-x64.zip"
scratch="$(mktemp -d)"
trap 'rm -rf "$scratch"' EXIT

runtime="${ORBIT_ELECTRON_ZIP:-$scratch/$archive}"
if [[ -z "${ORBIT_ELECTRON_ZIP:-}" ]]; then
  curl --fail --location --retry 3 "https://github.com/electron/electron/releases/download/v$version/$archive" --output "$runtime"
fi
printf '%s  %s\n' "$checksum" "$runtime" | shasum -a 256 -c -

folder=Iron-Orbit-v2.15.6.1.1-SteamDeck-x64
bundle="$scratch/$folder"
mkdir -p "$bundle"
unzip -q "$runtime" -d "$bundle"
mv "$bundle/electron" "$bundle/iron-orbit"
chmod 755 "$bundle/iron-orbit"
appDir="$bundle/resources/app"
mkdir -p "$appDir/game"
cp "$root/steam-deck/main.cjs" "$root/steam-deck/preload.cjs" "$appDir/"
printf '%s\n' '{"name":"iron-orbit-steam-deck","version":"2.15.6.1.1+build.0083","main":"main.cjs","private":true}' > "$appDir/package.json"
for entry in index.html manifest.webmanifest icon.png icon512.png css js assets; do
  cp -R "$root/$entry" "$appDir/game/"
done
cp "$root/steam-deck/INSTALL.md" "$root/steam-deck/NOTICES.md" "$root/icon512.png" "$bundle/"
cp -R "$root/steam-deck/library-artwork" "$bundle/"
(cd "$scratch" && zip -qr "$folder.zip" "$folder")
mv "$scratch/$folder.zip" "$out/$folder.zip"
(cd "$out" && shasum -a 256 "$folder.zip" > "$folder.zip.sha256")
