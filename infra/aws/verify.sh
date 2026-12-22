#!/usr/bin/env bash
# Check that CloudFront serves a build for the public host name.
# Connects straight to the distribution, so it also works before DNS exists.
# Usage: infra/aws/verify.sh <dist-dir> <host> <distribution-domain>
set -euo pipefail

usage='Usage: verify.sh <dist-dir> <host> <distribution-domain>'
dist=${1:?$usage}
host=${2:?$usage}
edge=${3:?$usage}
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT

fetch() {
  curl --fail --silent --show-error --compressed --retry 3 --max-time 30 \
    --connect-to "$host:443:$edge:443" --dump-header "$tmp/headers" --output "$tmp/body" "https://$host$1"
}

same() {
  fetch "$1" && cmp "$tmp/body" "$dist/$2" || { echo "Unexpected response for $1" >&2; exit 1; }
}

header() {
  fetch "$1"
  grep -qi "^$2: $3" "$tmp/headers" || { echo "$1: expected $2: $3" >&2; exit 1; }
}

same / index.html
same /settings index.html
count=0
while IFS= read -r -d '' file; do
  path=${file#"$dist"/}
  same "/$path" "$path"
  count=$((count + 1))
done < <(find "$dist" -type f ! -path '*/.vite/*' ! -name AGENTS.md -print0)

header / cache-control no-cache
header /sw.js cache-control no-cache
header /sw.js content-type '\(text\|application\)/javascript'
header /manifest.webmanifest content-type application/manifest+json

echo "Verified $count files at https://$host"
