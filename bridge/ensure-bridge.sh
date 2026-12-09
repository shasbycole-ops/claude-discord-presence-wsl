#!/usr/bin/env bash
# Ensure the Discord RPC bridge relay is running (idempotent).
# Safe to call on every shell open: it no-ops if already running, or if
# npiperelay.exe has not been staged yet.

NPIPERELAY="${NPIPERELAY:-$HOME/discord-bridge/npiperelay.exe}"
RELAY="$HOME/discord-bridge/relay.js"
LOG="$HOME/discord-bridge/relay.log"

# Nothing to do until the Windows helper is in place.
[ -f "$NPIPERELAY" ] || exit 0
[ -f "$RELAY" ] || exit 0

# Already running? Leave it alone.
if pgrep -f "discord-bridge/relay.js" >/dev/null 2>&1; then
  exit 0
fi

nohup node "$RELAY" > "$LOG" 2>&1 &
disown 2>/dev/null || true
exit 0
