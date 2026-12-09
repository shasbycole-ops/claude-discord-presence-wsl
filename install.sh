#!/usr/bin/env bash
# One-shot installer for Claude Code -> Discord Rich Presence on WSL2.
# Run from the repo root:  bash install.sh
#
# Optional: set your own card text first, e.g.
#   CARD_LINE1="Shipping features" CARD_LINE2="Powered by Claude Code" bash install.sh
set -euo pipefail

REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BRIDGE_DIR="$HOME/discord-bridge"
PKG="claude-code-discord-status@2.0.1"

say() { printf '\n\033[1;36m==> %s\033[0m\n' "$*"; }

# 0. sanity
command -v node >/dev/null || { echo "Node.js is required (install via nvm)."; exit 1; }
command -v npm  >/dev/null || { echo "npm is required."; exit 1; }
grep -qi microsoft /proc/version 2>/dev/null || echo "WARNING: this doesn't look like WSL — the bridge is WSL-specific."

# 1. install the presence package (pinned so the patches apply cleanly)
say "Installing $PKG (global)"
npm install -g "$PKG"

# 2. run its interactive setup if config doesn't exist yet (wires Claude Code hooks + Discord)
if [ ! -f "$HOME/.claude-presence/config.json" ]; then
  say "Running claude-presence setup (interactive)"
  echo "Follow the prompts: it adds the Claude Code hooks and connects to Discord."
  claude-presence setup || { echo "Run 'claude-presence setup' manually, then re-run this script."; exit 1; }
fi

# 3. stage the WSL<->Windows bridge
say "Staging the Discord IPC bridge in $BRIDGE_DIR"
mkdir -p "$BRIDGE_DIR"
install -m 0644 "$REPO_DIR/bridge/relay.js"          "$BRIDGE_DIR/relay.js"
install -m 0755 "$REPO_DIR/bridge/ensure-bridge.sh"  "$BRIDGE_DIR/ensure-bridge.sh"
install -m 0755 "$REPO_DIR/bridge/get-npiperelay.sh" "$BRIDGE_DIR/get-npiperelay.sh"

say "Downloading + verifying npiperelay.exe"
bash "$BRIDGE_DIR/get-npiperelay.sh" "$BRIDGE_DIR"

# 4. auto-start the bridge on every interactive shell (idempotent)
say "Adding bridge auto-start to ~/.bashrc"
if ! grep -q "Discord presence bridge" "$HOME/.bashrc" 2>/dev/null; then
  cat >> "$HOME/.bashrc" <<'EOF'

# --- Discord presence bridge (claude-presence) auto-start ---
case $- in *i*) bash "$HOME/discord-bridge/ensure-bridge.sh" >/dev/null 2>&1 ;; esac
# --- end Discord presence bridge ---
EOF
  echo "Added."
else
  echo "Already present — skipped."
fi

# 5. start the bridge now
say "Starting the bridge"
bash "$BRIDGE_DIR/ensure-bridge.sh"
sleep 1

# 6. apply the patches (custom text + whole-session persistence)
say "Applying patches (card text + session-lifetime fix)"
node "$REPO_DIR/patches/apply-patches.mjs"

# 7. restart the daemon so the patched preset loads
say "Restarting the presence daemon"
claude-presence stop  >/dev/null 2>&1 || true
sleep 1
claude-presence start -d >/dev/null 2>&1 || true
sleep 2
claude-presence status || true

say "Done!"
echo "Open a NEW Claude Code session (new terminal -> claude) and your card appears on Discord."
echo "It stays for the whole session and clears when you close it."
