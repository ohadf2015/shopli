#!/bin/bash
# Daily: render today's Shopli price-drop video, then post it. Sundays also refresh the format research.
set -uo pipefail
export PATH="/opt/homebrew/bin:$HOME/.local/bin:/usr/local/bin:$PATH"
cd "$(dirname "$0")" || exit 1
git pull -q --ff-only origin main >/dev/null 2>&1; [ -d node_modules ] || npm ci --silent
LOG="$HOME/.cache/shopli-social/run.log"
mkdir -p "$(dirname "$LOG")"
{
  echo "== $(date)"
  [ "$(date +%u)" = 7 ] && node research.mjs --days 30 --max-sec 40 --top 8
  out=$(node make.mjs) || exit 1
  echo "$out"
  case "$out" in *skipped*) exit 0;; esac
  node post.mjs; code=$?
  [ $code = 3 ] && echo "post skipped: Shopli TikTok not signed in on Ego, or no handle file"
  [ $code = 5 ] && echo "post skipped: Ego is signed in to another TikTok account"
  exit $code
} >> "$LOG" 2>&1
