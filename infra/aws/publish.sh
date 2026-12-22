#!/usr/bin/env bash
# Upload a production build to the site bucket.
# Usage: infra/aws/publish.sh <dist-dir> <bucket> [extra "aws s3 cp" flags, e.g. --dryrun]
set -euo pipefail

dist=${1:?Usage: publish.sh <dist-dir> <bucket>}
bucket=${2:?Usage: publish.sh <dist-dir> <bucket>}
shift 2

# Vite's hashed files are directly in assets/. Its subfolders (audio, cards,
# models, ...) come from public/ and keep their names when their content changes,
# so browsers must revalidate them. CloudFront keeps them until the invalidation.
immutable='public, max-age=31536000, immutable'
revalidate='public, max-age=0, s-maxage=86400, must-revalidate'

put() {
  aws s3 cp "$dist" "s3://$bucket" --recursive --no-progress --exclude '*' "$@"
}

# Nothing is deleted: open pages can still load the previous build's chunks.
put --include 'assets/*' --exclude 'assets/*/*' --cache-control "$immutable" "$@"

# Types the AWS CLI does not reliably know.
typed=(
  'webmanifest=application/manifest+json'
  'uikitml=text/plain; charset=utf-8'
  'otf=font/otf'
  'glb=model/gltf-binary'
  'webp=image/webp'
)
skip=()
for entry in "${typed[@]}"; do
  put --include "*.${entry%%=*}" --content-type "${entry#*=}" --cache-control "$revalidate" "$@"
  skip+=(--exclude "*.${entry%%=*}")
done

put --include '*' "${skip[@]}" \
  --exclude 'assets/*' --include 'assets/*/*' "${skip[@]}" \
  --exclude '.vite/*' --exclude '*AGENTS.md' --exclude index.html --exclude sw.js \
  --cache-control "$revalidate" "$@"

# Switch to the new build last, once everything it refers to is in place.
put --include index.html --cache-control no-cache "$@"
put --include sw.js --cache-control no-cache "$@"
