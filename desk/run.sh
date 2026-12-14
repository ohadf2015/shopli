#!/usr/bin/env bash
# launchd job on the owner's Mac (com.ohad.agy.shopli-desk): runs the desk from main, never from a checkout someone is editing.
set -uo pipefail
export PATH="$HOME/.local/bin:/opt/homebrew/bin:/usr/local/bin:$PATH"
W=$(mktemp -d); trap 'rm -rf "$W"' EXIT
echo "== $(date)"
for f in lib early guides; do
  gh api -H "Accept: application/vnd.github.raw" "repos/ohadf2015/shopli/contents/desk/$f.mjs?ref=main" > "$W/$f.mjs" || exit 1
done
code=0
node "$W/early.mjs" || code=$?
node "$W/guides.mjs" || code=$?
exit $code
