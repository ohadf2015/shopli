#!/usr/bin/env bash
# Vercel ignored build step: exit 0 skips the build, exit 1 builds.
[ "$VERCEL_ENV" = "preview" ] && exit 0
base="${VERCEL_GIT_PREVIOUS_SHA:-HEAD^}"
files=$(git diff --name-only "$base" HEAD 2>/dev/null) || exit 1
[ -n "$files" ] || exit 1
if printf '%s\n' "$files" | grep -qvE '^(docs/|tests/|\.claude/|\.github/|[^/]+\.md$)'; then exit 1; fi
echo "Only docs or tests changed since $base; skipping the build."
exit 0
