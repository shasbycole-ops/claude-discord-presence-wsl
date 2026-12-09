#!/usr/bin/env node
/**
 * Patches a global install of `claude-code-discord-status@2.0.1` so that:
 *   1. The card shows ONE fixed set of lines (your vibe text) in every state.
 *   2. The card lives for the WHOLE Claude session — it is no longer deleted
 *      the moment the daemon thinks the session's PID is dead; only the real
 *      SessionEnd hook (or daemon restart) removes it.
 *   3. removeTimeout is raised so a dormant-but-open session is never auto-cleared.
 *
 * Customise your two lines with env vars:
 *   CARD_LINE1="Vibecoding the space station" CARD_LINE2="Phase 2: Vibecoding the sun" \
 *     node patches/apply-patches.mjs
 *
 * Safe to re-run (idempotent). A backup of the daemon bundle is written next to it.
 * NOTE: `claude-presence update` reinstalls the package and WIPES patches 1 & 2
 * (re-run this script after any update). The removeTimeout config (patch 3) survives.
 */
import { execSync } from 'node:child_process';
import { readFileSync, writeFileSync, existsSync, copyFileSync } from 'node:fs';
import { join } from 'node:path';
import { homedir } from 'node:os';

const LINE1 = process.env.CARD_LINE1 || 'Vibecoding the space station';
const LINE2 = process.env.CARD_LINE2 || 'Phase 2: Vibecoding the sun';
const q1 = JSON.stringify(LINE1);
const q2 = JSON.stringify(LINE2);

// ---- locate the global package ----
let root;
try {
  root = execSync('npm root -g', { encoding: 'utf8' }).trim();
} catch {
  console.error('Could not run `npm root -g`. Is Node/npm on PATH?');
  process.exit(1);
}
const daemon = join(root, 'claude-code-discord-status', 'dist', 'daemon', 'index.js');
if (!existsSync(daemon)) {
  console.error(`Daemon not found at:\n  ${daemon}\nInstall it first:\n  npm i -g claude-code-discord-status@2.0.1`);
  process.exit(1);
}

let src = readFileSync(daemon, 'utf8');
const backup = daemon + '.orig';
if (!existsSync(backup)) { copyFileSync(daemon, backup); console.log(`Backed up pristine bundle -> ${backup}`); }

let applied = 0, skipped = 0;
function patch(name, oldText, newText) {
  if (src.includes(newText) && !src.includes(oldText)) { console.log(`• ${name}: already applied`); skipped++; return; }
  if (!src.includes(oldText)) { console.warn(`! ${name}: anchor NOT found (version mismatch?) — skipped`); skipped++; return; }
  src = src.replace(oldText, newText); console.log(`• ${name}: patched`); applied++;
}

// ---- patch 1a: single-session preset text ----
patch('single-session text',
`  singleSessionStateMessages: ["Coding", "Active", "Working", "Developing", "In progress", "Busy"],
  singleSessionDetails: {
    coding: ["Editing code", "Writing code", "Making changes", "Modifying files"],
    terminal: ["Running commands", "In the terminal", "Executing tasks", "Running scripts"],
    searching: ["Searching code", "Finding references", "Looking up code", "Navigating files"],
    thinking: ["Thinking", "Analyzing", "Planning", "Evaluating"],
    reading: ["Reading code", "Reviewing files", "Studying code", "Loading context"],
    idle: ["Idle", "Waiting", "On standby", "Ready"],
    starting: ["Starting", "Initializing", "Loading", "Booting"]
  },
  singleSessionDetailsFallback: ["Working", "Busy", "Active", "In progress"],`,
`  singleSessionStateMessages: [${q2}],
  singleSessionDetails: {
    coding: [${q1}],
    terminal: [${q1}],
    searching: [${q1}],
    thinking: [${q1}],
    reading: [${q1}],
    idle: [${q1}],
    starting: [${q1}]
  },
  singleSessionDetailsFallback: [${q1}],`);

// ---- patch 1b: multi-session preset text ----
patch('multi-session text',
`  multiSessionMessages: {
    2: ["2 projects active", "2 sessions running", "Working on 2 projects", "Across 2 codebases"],
    3: ["3 projects active", "3 sessions running", "Working on 3 projects", "Across 3 codebases"],
    4: ["4 projects active", "4 sessions running", "Working on 4 projects", "Across 4 codebases"]
  },
  multiSessionMessagesOverflow: [
    "{n} projects active",
    "{n} sessions running",
    "Working on {n} projects",
    "Across {n} codebases"
  ],
  multiSessionTooltips: [
    "Multiple sessions active",
    "Parallel development",
    "Multi-project workflow",
    "Working across repos",
    "Concurrent sessions",
    "Multitasking"
  ]`,
`  multiSessionMessages: {
    2: [${q1}],
    3: [${q1}],
    4: [${q1}]
  },
  multiSessionMessagesOverflow: [
    ${q1}
  ],
  multiSessionTooltips: [
    ${q2}
  ]`);

// ---- patch 2: reaper keeps the card for the whole session ----
patch('session-lifetime reaper',
`      if (!this.isPidAlive(session.pid)) {
        if (this.platform === "win32") {
          if (session.status !== "idle") {
            session.status = "idle";
            changed = true;
          }
        } else {
          this.sessions.delete(id);
          changed = true;
        }
        continue;`,
`      if (!this.isPidAlive(session.pid)) {
        if (session.status !== "idle") {
          session.status = "idle";
          changed = true;
        }
        continue;`);

writeFileSync(daemon, src);
console.log(`\nDaemon patched (${applied} applied, ${skipped} skipped).`);

// ---- patch 3: removeTimeout in config (survives package updates) ----
const cfgPath = join(homedir(), '.claude-presence', 'config.json');
if (existsSync(cfgPath)) {
  const cfg = JSON.parse(readFileSync(cfgPath, 'utf8'));
  cfg.removeTimeout = 31536000000; // ~1 year: effectively never auto-remove while open
  writeFileSync(cfgPath, JSON.stringify(cfg, null, 2));
  console.log(`• removeTimeout set in ${cfgPath}`);
} else {
  console.warn(`! ${cfgPath} not found — run \`claude-presence setup\` first, then re-run this script.`);
}

console.log('\nNow restart the daemon:\n  claude-presence stop && claude-presence start -d');
console.log('Then open a NEW Claude Code session to see the card.');
