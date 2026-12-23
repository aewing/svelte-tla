#!/usr/bin/env bash
# The pinned web platform tests together with the tools that run them in browsers. The gate itself needs no tools.
set -euo pipefail
dir=$1
read -r repository commit < <(node -p "const p = require('./toolchain/pins.json').suites.wpt; p.repository + ' ' + p.commit")
paths=()
while read -r p; do paths+=("$p"); done < <(node -p "require('./toolchain/pins.json').suites.wpt.paths.map((p) => '/' + p).join('\n')")
git init -q "$dir"
git -C "$dir" remote add origin "$repository"
git -C "$dir" sparse-checkout set --no-cone '/*' '!/*/' /tools /docs /infrastructure "${paths[@]}"
git -C "$dir" fetch -q --depth 1 --filter=blob:none origin "$commit"
git -C "$dir" -c advice.detachedHead=false checkout -q FETCH_HEAD
test "$(git -C "$dir" rev-parse HEAD)" = "$commit"
