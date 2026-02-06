#!/usr/bin/env bash
# L1: Documentation Link Checker
# Scans markdown files for broken internal links

set -euo pipefail

REPO_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
ERRORS=0

echo "Checking internal links in markdown files..."

while IFS= read -r file; do
  # Extract markdown links: [text](path)
  while IFS= read -r link; do
    # Skip external links, anchors, and mailto
    if [[ "$link" =~ ^https?:// ]] || [[ "$link" =~ ^# ]] || [[ "$link" =~ ^mailto: ]]; then
      continue
    fi

    # Remove anchor from link
    clean_link="${link%%#*}"

    if [[ -z "$clean_link" ]]; then
      continue
    fi

    # Resolve relative to file's directory
    file_dir="$(dirname "$file")"
    target="$file_dir/$clean_link"

    if [[ ! -e "$target" ]]; then
      echo "BROKEN: $file -> $link (target: $target)"
      ERRORS=$((ERRORS + 1))
    fi
  done < <(grep -oP '\]\(\K[^)]+' "$file" 2>/dev/null || true)
done < <(find "$REPO_ROOT" -name "*.md" -not -path "*/node_modules/*" -not -path "*/.git/*")

if [[ $ERRORS -gt 0 ]]; then
  echo ""
  echo "Found $ERRORS broken link(s)"
  exit 1
else
  echo "All internal links OK"
  exit 0
fi
