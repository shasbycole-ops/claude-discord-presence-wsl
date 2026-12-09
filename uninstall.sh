#!/usr/bin/env bash
# Remove the Discord presence setup created by install.sh.
set -uo pipefail

echo "Stopping daemon + bridge..."
claude-presence stop >/dev/null 2>&1 || true
pkill -f "discord-bridge/relay.js" 2>/dev/null || true

echo "Removing Claude Code hooks + config (claude-presence uninstall)..."
claude-presence uninstall >/dev/null 2>&1 || true

echo "Removing the bridge directory..."
rm -rf "$HOME/discord-bridge"

echo "Removing the ~/.bashrc auto-start block..."
if grep -q "Discord presence bridge" "$HOME/.bashrc" 2>/dev/null; then
  # delete the block between the marker comments (and the blank line before it)
  sed -i '/# --- Discord presence bridge (claude-presence) auto-start ---/,/# --- end Discord presence bridge ---/d' "$HOME/.bashrc"
  echo "Removed."
fi

echo "Optionally remove the npm package:  npm rm -g claude-code-discord-status"
echo "Done."
