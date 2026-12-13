#!/usr/bin/env bash
# Uploads the Angular builds for one environment and refreshes CloudFront.
#
#   infra/scripts/deploy-frontend.sh dev
#
# Run from the repository root after `npm run build -w frontend`, signed in to
# AWS (AWS_PROFILE=spomega-login). From HAN-82 the Terraform workflow runs it after an approved apply.
set -euo pipefail

env="${1:?usage: deploy-frontend.sh <dev|prod>}"
root="$(cd "$(dirname "$0")/../.." && pwd)"
tf_dir="$root/infra/envs/$env"

[[ -d "$tf_dir" ]] || { echo "Unknown environment: $env" >&2; exit 1; }

output() { terraform -chdir="$tf_dir" output -raw "$1"; }

# Never cached: the entry page and service worker files. Must match the
# no_cache_paths of the frontend_site module.
no_cache=(index.html ngsw.json ngsw-worker.js manifest.webmanifest)

deploy() {
  local app="$1" bucket="$2" distribution="$3"
  local dist="$root/frontend/dist/$app/browser"

  [[ -f "$dist/index.html" ]] || { echo "No build in $dist. Run: npm run build -w frontend" >&2; exit 1; }

  local excludes=()
  for file in "${no_cache[@]}"; do excludes+=(--exclude "$file"); done

  echo "Uploading $app to s3://$bucket"
  # Hashed bundles (main-AB12CD34.js, styles-....css): the name changes with
  # the content, so cache for a year. Unchanged bundles are skipped.
  aws s3 sync "$dist" "s3://$bucket" --only-show-errors \
    --exclude "*" --include "*-*.js" --include "*-*.css" \
    --cache-control "public, max-age=31536000, immutable"
  # Everything else keeps its name (icons, favicon, assets): cache for an
  # hour. Copied, not synced, so the headers are rewritten on every deploy.
  aws s3 cp "$dist" "s3://$bucket" --recursive --only-show-errors "${excludes[@]}" \
    --exclude "*-*.js" --exclude "*-*.css" \
    --cache-control "public, max-age=3600"
  # Entry page and service worker files: always revalidate.
  for file in "${no_cache[@]}"; do
    if [[ -f "$dist/$file" ]]; then
      aws s3 cp "$dist/$file" "s3://$bucket/$file" --cache-control "no-cache" --only-show-errors
    fi
  done
  # Remove files that are no longer in the build. Everything is uploaded by
  # now, so this only deletes.
  aws s3 sync "$dist" "s3://$bucket" --delete --only-show-errors --size-only

  local paths=()
  for file in "${no_cache[@]}"; do paths+=("/$file"); done
  aws cloudfront create-invalidation --distribution-id "$distribution" --paths "${paths[@]}" \
    --query 'Invalidation.Id' --output text >/dev/null
  echo "Deployed $app"
}

deploy app "$(output app_bucket)" "$(output app_distribution_id)"
deploy admin "$(output admin_bucket)" "$(output admin_distribution_id)"

echo "App:   $(output app_url)"
echo "Admin: $(output admin_url)"
