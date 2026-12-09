#!/usr/bin/env bash
# Download jstarks/npiperelay v0.1.0 and verify it by SHA-256 before use.
# npiperelay is the Windows helper that bridges WSL <-> the Discord named pipe.
set -euo pipefail

DEST_DIR="${1:-$HOME/discord-bridge}"
DEST="$DEST_DIR/npiperelay.exe"
URL="https://github.com/jstarks/npiperelay/releases/download/v0.1.0/npiperelay_windows_amd64.zip"
EXPECTED_SHA="ff41951c3f519138bb0e61038d7155c6c38194d4d8a3304f46c67c4572ee8bec"

mkdir -p "$DEST_DIR"

if [ -f "$DEST" ] && [ "$(sha256sum "$DEST" | cut -d' ' -f1)" = "$EXPECTED_SHA" ]; then
  echo "npiperelay.exe already present and verified."
  exit 0
fi

tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT

echo "Downloading npiperelay v0.1.0..."
if command -v curl >/dev/null 2>&1; then
  curl -fsSL "$URL" -o "$tmp/npiperelay.zip"
else
  wget -qO "$tmp/npiperelay.zip" "$URL"
fi

if command -v unzip >/dev/null 2>&1; then
  unzip -o -q "$tmp/npiperelay.zip" -d "$tmp"
else
  echo "ERROR: 'unzip' is required (sudo apt install unzip)." >&2
  exit 1
fi

exe="$(find "$tmp" -iname 'npiperelay.exe' | head -1)"
if [ -z "$exe" ]; then
  echo "ERROR: npiperelay.exe not found in the downloaded archive." >&2
  exit 1
fi

got="$(sha256sum "$exe" | cut -d' ' -f1)"
if [ "$got" != "$EXPECTED_SHA" ]; then
  echo "ERROR: checksum mismatch!" >&2
  echo "  expected: $EXPECTED_SHA" >&2
  echo "  got:      $got" >&2
  echo "Refusing to install an unverified binary." >&2
  exit 1
fi

install -m 0755 "$exe" "$DEST"
echo "npiperelay.exe verified and installed to $DEST"
