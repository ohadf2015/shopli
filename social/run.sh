#!/bin/bash
# Daily: find products rising on TikTok and build their trend pages, film one new trend page,
# render today's Shopli price-drop video, then post both. Sundays also refresh the format research.
set -uo pipefail
export PATH="/opt/homebrew/bin:$HOME/.local/bin:/usr/local/bin:$PATH"
cd "$(dirname "$0")" || exit 1
git pull -q --ff-only origin main >/dev/null 2>&1; [ -d node_modules ] || npm ci --silent
LOG="$HOME/.cache/shopli-social/run.log"
mkdir -p "$(dirname "$LOG")"
dir_of() { sed -n 's/.*"dir":"\([^"]*\)".*/\1/p' <<<"$1" | head -1; }
post() {
  node post.mjs "$1"; local code=$?
  [ $code = 3 ] && echo "post skipped: Shopli TikTok not signed in on Ego, or no handle file"
  [ $code = 5 ] && echo "post skipped: Ego is signed in to another TikTok account"
  return $code
}
{
  echo "== $(date)"
  [ "$(date +%u)" = 7 ] && node research.mjs --days 30 --max-sec 40 --top 8
  node tiktok-trends.mjs || echo "tiktok-trends failed ($?)"
  tv=$(node trend-video.mjs) || echo "trend-video failed ($?)"
  echo "$tv"
  code=0
  out=$(node make.mjs) || code=1
  echo "$out"
  case "$out" in *skipped*) ;; *) [ $code = 0 ] && { post "$(dir_of "$out")" || code=$?; } ;; esac
  case "$tv" in *rendered*) post "$(dir_of "$tv")" || code=$? ;; esac
  exit $code
} >> "$LOG" 2>&1
