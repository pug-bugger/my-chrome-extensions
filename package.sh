#!/usr/bin/env bash
# Makes the zip files to upload to the Chrome Web Store:
#   dist/decorations-<version>.zip
#   dist/sf-link-copier-<version>.zip
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p dist

for folder in extensions/*/; do
  name=$(basename "$folder")
  version=$(sed -n 's/^  "version": "\(.*\)",$/\1/p' "$folder/manifest.json")
  zip="$PWD/dist/$name-$version.zip"
  rm -f "$zip"
  # The store wants manifest.json at the top level of the zip.
  (cd "$folder" && zip -qr -X "$zip" . -x "*.DS_Store")
  echo "dist/$name-$version.zip"
done
