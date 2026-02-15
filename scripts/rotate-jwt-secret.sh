#!/usr/bin/env bash
# JWT Secret Rotation Script
#
# Rotates JWT_SECRET with zero-downtime using dual-key verification.
#
# Steps:
#   1. Generates a new 48-byte base64 secret
#   2. Moves current JWT_SECRET → JWT_SECRET_PREVIOUS
#   3. Sets new JWT_SECRET
#   4. Prints the new .env values to apply
#   5. After applying + restarting, wait 15 minutes (access token TTL)
#   6. Remove JWT_SECRET_PREVIOUS
#
# Usage:
#   ./scripts/rotate-jwt-secret.sh              Generate new values
#   ./scripts/rotate-jwt-secret.sh --env-file   Update .env file in-place

set -euo pipefail

NEW_SECRET=$(openssl rand -base64 48)

echo "=== JWT Secret Rotation ==="
echo ""
echo "New environment variables to set:"
echo ""

if [ -n "${JWT_SECRET:-}" ]; then
  echo "  JWT_SECRET_PREVIOUS=${JWT_SECRET}"
else
  echo "  # JWT_SECRET_PREVIOUS not set (no current secret to rotate from)"
fi

echo "  JWT_SECRET=${NEW_SECRET}"
echo ""
echo "Steps:"
echo "  1. Set both variables in your environment / .env / secrets manager"
echo "  2. Restart the API server (graceful reload)"
echo "  3. Wait 15 minutes (access token TTL)"
echo "  4. Remove JWT_SECRET_PREVIOUS"
echo "  5. Restart again (optional, saves memory from holding two secrets)"
echo ""
echo "During the rotation window, tokens signed with EITHER secret are accepted."
echo "New tokens are always signed with the current JWT_SECRET."

if [ "${1:-}" = "--env-file" ]; then
  ENV_FILE="${2:-.env}"
  if [ ! -f "$ENV_FILE" ]; then
    echo ""
    echo "Error: $ENV_FILE not found"
    exit 1
  fi

  # Read current JWT_SECRET from .env
  CURRENT=$(grep -E '^JWT_SECRET=' "$ENV_FILE" | head -1 | cut -d= -f2-)

  if [ -n "$CURRENT" ]; then
    # Set or update JWT_SECRET_PREVIOUS
    if grep -q '^JWT_SECRET_PREVIOUS=' "$ENV_FILE"; then
      sed -i "s|^JWT_SECRET_PREVIOUS=.*|JWT_SECRET_PREVIOUS=${CURRENT}|" "$ENV_FILE"
    else
      echo "JWT_SECRET_PREVIOUS=${CURRENT}" >> "$ENV_FILE"
    fi
  fi

  # Update JWT_SECRET
  sed -i "s|^JWT_SECRET=.*|JWT_SECRET=${NEW_SECRET}|" "$ENV_FILE"

  echo ""
  echo "Updated $ENV_FILE with new secrets."
  echo "Restart the API server to apply."
fi
