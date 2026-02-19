#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

mapfile -t TEST_FILES < <(find src -type f \( -name "*.test.ts" -o -name "*.test.tsx" \) | sort)

if [ "${#TEST_FILES[@]}" -eq 0 ]; then
  echo "No test files found."
  exit 0
fi

for test_file in "${TEST_FILES[@]}"; do
  NODE_OPTIONS=--max-old-space-size=4096 pnpm exec vitest run "$test_file"
done