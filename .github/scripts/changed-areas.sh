#!/usr/bin/env bash
# Prints which parts of the repository changed, as GitHub step outputs:
#   frontend=true|false  backend=true|false  infra=true|false
#
# Usage: changed-areas.sh <base-sha>
# Compares <base-sha> with HEAD. If the base is missing (first push of a
# branch, or a shallow history), everything counts as changed.
set -euo pipefail

base="${1:-}"
frontend=false
backend=false
infra=false

everything() { frontend=true; backend=true; infra=true; }

if [[ -z "$base" || "$base" =~ ^0+$ ]] || ! git cat-file -e "$base^{commit}" 2>/dev/null; then
  echo "No usable base commit; checking everything." >&2
  everything
else
  while IFS= read -r file; do
    case "$file" in
      frontend/*) frontend=true ;;
      backend/*) backend=true ;;
      packages/contracts/*) frontend=true; backend=true ;;
      infra/*) infra=true ;;
      # Shared tooling and the workflows themselves: check everything.
      package.json | package-lock.json | tsconfig.base.json | eslint.config.js | \
        .prettierrc | .prettierignore | .nvmrc | .github/*) everything ;;
    esac
  done < <(git diff --name-only "$base" HEAD)
fi

echo "frontend=$frontend"
echo "backend=$backend"
echo "infra=$infra"
