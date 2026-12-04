#!/usr/bin/env bash
# Library fence: fail if anything that could be library content, a library
# index, or a practice-record backup is tracked in this public repository,
# or if a personal absolute path has leaked into source.
# See docs/mac/architecture-library.md §9.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
fail=0

ext='mp4|m4v|mov|mkv|webm|avi|mp3|m4a|m4b|wav|flac|aac|ogg|opus|pdf|epub|mobi|azw|azw3|djvu|cbz|cbr|tif|tiff|sqlite|sqlite3|sqlite-wal|sqlite-shm|db|tgz|tar\.gz|zip|plist\.local|local\.json'
bad=$(git ls-files | grep -iE "\.(${ext})$" || true)
if [ -n "$bad" ]; then
  echo "Library fence: tracked media, ebook, database or archive files:" >&2
  echo "$bad" >&2
  fail=1
fi

bad=$(git ls-files | grep -iE '(^|/)(astrum-(auto)?backup-[^/]*\.json|roots\.plist|Local\.xcconfig)$' || true)
if [ -n "$bad" ]; then
  echo "Library fence: tracked backups or local configuration:" >&2
  echo "$bad" >&2
  fail=1
fi

# Personal absolute paths in shipped source (web, Tauri, native shell).
dirs=()
for d in src src-tauri/src apple; do [ -d "$d" ] && dirs+=("$d"); done
if [ ${#dirs[@]} -gt 0 ]; then
  bad=$(git grep -nE '/Users/[A-Za-z0-9._-]+/' -- "${dirs[@]}" || true)
  if [ -n "$bad" ]; then
    echo "Library fence: absolute home-directory paths in source:" >&2
    echo "$bad" >&2
    fail=1
  fi
fi

[ "$fail" -eq 0 ] && echo "Library fence: clean."
exit "$fail"
