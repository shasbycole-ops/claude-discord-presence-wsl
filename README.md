# Claude Code → Discord Rich Presence (WSL2)

Show what Claude Code is doing as a live **Discord Rich Presence** card — and keep
it up for the whole session with your own custom text.

This repo wraps [`claude-code-discord-status`](https://www.npmjs.com/package/claude-code-discord-status)
with two things that make it actually work nicely on **WSL2**:

1. **A pure-Node bridge** so the Linux daemon can reach Discord's named pipe on
   Windows (no `sudo`, no `socat`).
2. **Patches** so the card shows one fixed vibe line and stays visible for the
   **entire session** (the stock daemon deletes the card seconds after start on Linux).

> Tested on WSL2 (Ubuntu) + Node 24 + `claude-code-discord-status@2.0.1`.

---

## Why the bridge?

Discord runs on **Windows** and listens on a named pipe (`\\.\pipe\discord-ipc-0`).
The presence daemon runs in **Linux (WSL)** and expects a Unix socket at
`$XDG_RUNTIME_DIR/discord-ipc-0`. Nothing connects the two out of the box.

`bridge/relay.js` listens on that Unix socket and forwards every connection to the
Windows pipe via [`npiperelay.exe`](https://github.com/jstarks/npiperelay). Pure
Node — no `socat`, no root.

## Prerequisites

- **WSL2** with a Linux distro (Ubuntu etc.)
- **Discord desktop app running on Windows** (not the browser)
- **Node.js + npm** inside WSL (nvm recommended)
- **Claude Code** installed in WSL
- `unzip` (`sudo apt install unzip`) — used to extract npiperelay

## Install

```bash
git clone <this-repo> claude-discord-presence-wsl
cd claude-discord-presence-wsl

# optional: pick your own two lines of card text
export CARD_LINE1="Vibecoding the space station"
export CARD_LINE2="Phase 2: Vibecoding the sun"

bash install.sh
```

The installer will:
1. `npm i -g claude-code-discord-status@2.0.1`
2. run `claude-presence setup` (wires the Claude Code hooks + connects Discord) if not already done
3. stage the bridge into `~/discord-bridge/` and download + **SHA-256 verify** `npiperelay.exe`
4. add a one-line auto-start to `~/.bashrc` (bridge comes up on every WSL shell)
5. start the bridge
6. apply the patches (custom text + whole-session persistence)
7. restart the daemon

Then **open a new Claude Code session** — your card shows on Discord and stays until you close the session.

## Customise the card text

Two lines: line 1 is the main text, line 2 is the smaller line under it.

```bash
CARD_LINE1="Shipping features" CARD_LINE2="Powered by Claude Code" \
  node patches/apply-patches.mjs
claude-presence stop && claude-presence start -d
```

## How it behaves

- Card **appears** when a Claude Code session starts.
- Stays up the **whole session**, even when idle.
- **Clears** when you close the session (the `SessionEnd` hook removes it).
- A crash with no clean exit leaves a stale card until the next WSL reboot
  (restarting WSL clears the daemon's in-memory sessions).

## Commands

```bash
claude-presence status             # expect: Discord Connected
claude-presence stop | start -d    # restart the daemon
tail -f ~/discord-bridge/relay.log # bridge logs
```

## Updating the package

`claude-presence update` reinstalls the package and **wipes the daemon patches**
(custom text + session-lifetime fix). After updating, re-run:

```bash
node patches/apply-patches.mjs
claude-presence stop && claude-presence start -d
```

(The `removeTimeout` config patch lives in `~/.claude-presence/config.json` and survives updates.)

## Uninstall

```bash
bash uninstall.sh
```

## Layout

```
install.sh                 # one-shot installer
uninstall.sh               # tear everything down
bridge/
  relay.js                 # Unix-socket <-> Windows-pipe relay (pure Node)
  ensure-bridge.sh         # idempotent starter (used by the .bashrc auto-start)
  get-npiperelay.sh        # downloads + SHA-256 verifies npiperelay.exe
patches/
  apply-patches.mjs        # custom card text + whole-session persistence
```

## Credits

- [`claude-code-discord-status`](https://www.npmjs.com/package/claude-code-discord-status) — the underlying presence daemon + CLI.
- [`npiperelay`](https://github.com/jstarks/npiperelay) by jstarks — the Windows pipe bridge.
