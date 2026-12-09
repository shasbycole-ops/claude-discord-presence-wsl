#!/usr/bin/env node
// WSL2 <-> Windows Discord RPC bridge.
// Listens on a Unix socket where the Discord RPC client library looks
// (XDG_RUNTIME_DIR/discord-ipc-0 and /tmp/discord-ipc-0) and forwards each
// connection to the Windows Discord named pipe via npiperelay.exe.
//
// This replaces the usual `socat + npiperelay` recipe with pure Node, so no
// sudo / socat install is needed.
//
// Start it with:
//   nohup node ~/discord-bridge/relay.js > ~/discord-bridge/relay.log 2>&1 &

const net = require('net');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const NPIPERELAY = process.env.NPIPERELAY ||
  path.join(process.env.HOME, 'discord-bridge', 'npiperelay.exe');
const PIPE = '//./pipe/discord-ipc-0';

if (!fs.existsSync(NPIPERELAY)) {
  console.error('npiperelay.exe not found at ' + NPIPERELAY);
  console.error('Set NPIPERELAY=/path/to/npiperelay.exe or place it in ~/discord-bridge/');
  process.exit(1);
}

const targets = [];
if (process.env.XDG_RUNTIME_DIR) {
  targets.push(path.join(process.env.XDG_RUNTIME_DIR, 'discord-ipc-0'));
}
targets.push('/tmp/discord-ipc-0');

for (const sockPath of targets) {
  try { fs.unlinkSync(sockPath); } catch (_) {}

  const server = net.createServer((conn) => {
    const child = spawn(NPIPERELAY, ['-ep', '-s', PIPE], {
      stdio: ['pipe', 'pipe', 'inherit'],
    });
    conn.pipe(child.stdin);
    child.stdout.pipe(conn);

    const cleanup = () => {
      try { child.kill(); } catch (_) {}
      try { conn.destroy(); } catch (_) {}
    };
    conn.on('error', cleanup);
    conn.on('close', cleanup);
    child.on('error', (e) => { console.error('npiperelay error:', e.message); cleanup(); });
    child.on('exit', cleanup);
  });

  server.on('error', (e) => console.error('socket error', sockPath, e.message));
  server.listen(sockPath, () => console.log('bridge listening on', sockPath));
}

console.log('Discord RPC bridge up. npiperelay:', NPIPERELAY);
