#!/usr/bin/env bash
set -euo pipefail

version=${SKILLZ_VERSION:-dev}
[[ "$version" == dev || "$version" =~ ^v[0-9]+\.[0-9]+\.[0-9]+$ ]]
mkdir -p dist
binary="$PWD/dist/skillz"
options=(--trim src/skillz.ts --outfile "$binary" --define "SKILLZ_VERSION=\"$version\"")

smoke() {
  [[ "$("$binary" --version)" == "$version" ]] &&
    "$binary" list &&
    SKILLZ_BINARY="$binary" bun test
}

mode=aot
if ! bun compile "${options[@]}" || ! smoke; then
  echo "AOT build or compatibility test failed, retrying with bundled JavaScript" >&2
  mode=bundled
  bun build --compile --minify "${options[@]}"
  smoke
fi
echo "skillz $version ($mode) $(wc -c < "$binary") bytes" | tee -a "${GITHUB_STEP_SUMMARY:-/dev/null}"
