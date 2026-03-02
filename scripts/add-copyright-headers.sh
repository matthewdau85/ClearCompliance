#!/usr/bin/env bash
# One-time script to add copyright headers to all source files.
# Skips files that already contain the header. Preserves shebangs.

set -euo pipefail

HEADER_TS='// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.'

HEADER_CSS='/* Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved. */
/* Proprietary and confidential. Unauthorized copying is prohibited. */'

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
COUNT=0
SKIP=0
set +e  # Arithmetic with 0 returns exit code 1 in strict mode

process_file() {
  local file="$1"
  local header="$2"

  # Skip if already has copyright header
  if grep -q "Copyright.*ClearCompliance" "$file" 2>/dev/null; then
    ((SKIP++))
    return
  fi

  local first_line
  first_line=$(head -1 "$file")

  if [[ "$first_line" == "#!"* ]]; then
    # Preserve shebang: insert header after line 1 with blank line separator
    local rest
    rest=$(tail -n +2 "$file")
    printf '%s\n%s\n\n%s\n' "$first_line" "$header" "$rest" > "$file"
  else
    # Prepend header
    local content
    content=$(cat "$file")
    printf '%s\n\n%s\n' "$header" "$content" > "$file"
  fi

  ((COUNT++))
}

# Process TypeScript, TSX, JavaScript, MJS files
while IFS= read -r -d '' file; do
  process_file "$file" "$HEADER_TS"
done < <(find "$ROOT" -type f \( -name "*.ts" -o -name "*.tsx" -o -name "*.js" -o -name "*.mjs" \) \
  ! -path "*/node_modules/*" ! -path "*/dist/*" ! -path "*/build/*" ! -path "*/www/*" \
  ! -path "*/.next/*" ! -path "*/coverage/*" ! -path "*/.cache/*" ! -path "*/webapp-dist/*" \
  -print0)

# Process CSS files
while IFS= read -r -d '' file; do
  process_file "$file" "$HEADER_CSS"
done < <(find "$ROOT" -type f -name "*.css" \
  ! -path "*/node_modules/*" ! -path "*/dist/*" ! -path "*/build/*" ! -path "*/www/*" \
  ! -path "*/.next/*" ! -path "*/coverage/*" ! -path "*/.cache/*" ! -path "*/webapp-dist/*" \
  -print0)

# Process Prisma schema
PRISMA_FILE="$ROOT/infra/prisma/schema.prisma"
if [ -f "$PRISMA_FILE" ]; then
  if ! grep -q "Copyright.*ClearCompliance" "$PRISMA_FILE" 2>/dev/null; then
    content=$(cat "$PRISMA_FILE")
    printf '%s\n\n%s\n' "$HEADER_TS" "$content" > "$PRISMA_FILE"
    ((COUNT++))
  else
    ((SKIP++))
  fi
fi

echo "Done. Added headers to $COUNT files. Skipped $SKIP (already had headers)."
