#!/usr/bin/env bash
# Build the static upload folder for Freebuff Sites.
# The site itself has no build step; this only copies the public files.
set -euo pipefail
cd "$(dirname "$0")"

rm -rf dist
mkdir -p dist/assets/icons

for file in index.html styles.css app.js data.js manifest.json sw.js; do
  cp "$file" "dist/assets/$file"
done
cp icons/icon.svg icons/icon-192.png icons/icon-512.png dist/assets/icons/
cp worker/index.js dist/worker.js

echo "Built dist/ ($(find dist/assets -type f | wc -l | tr -d ' ') assets)"
