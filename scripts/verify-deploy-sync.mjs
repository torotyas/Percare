#!/usr/bin/env node
// © 2027 凱波工作室 Kaibo Studio
// Verifies that percare.pages.dev and torotyas.github.io/Percare both serve the expected /version.json.
// Usage: node scripts/verify-deploy-sync.mjs [--expected <ver>] [--primary <url>] [--backup <url>] [--timeout-sec <n>] [--interval-sec <n>]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function parseArgs(argv) {
  const vj = fs.existsSync(path.join(ROOT, 'version.json'))
    ? JSON.parse(fs.readFileSync(path.join(ROOT, 'version.json'), 'utf8'))
    : {};
  const opts = {
    expected: vj.version || '',
    expectedBuild: vj.build ?? null,
    primary: 'https://percare.pages.dev/version.json',
    backup: 'https://torotyas.github.io/Percare/version.json',
    timeoutSec: 360,
    intervalSec: 15,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--expected') opts.expected = argv[++i];
    else if (a === '--expected-build') opts.expectedBuild = Number(argv[++i]);
    else if (a === '--primary') opts.primary = argv[++i];
    else if (a === '--backup') opts.backup = argv[++i];
    else if (a === '--timeout-sec') opts.timeoutSec = Number(argv[++i]);
    else if (a === '--interval-sec') opts.intervalSec = Number(argv[++i]);
  }
  return opts;
}

async function fetchVersion(url) {
  const sep = url.includes('?') ? '&' : '?';
  const target = `${url}${sep}_ts=${Date.now()}`;
  try {
    const res = await fetch(target, { cache: 'no-store', headers: { 'Cache-Control': 'no-cache' } });
    if (!res.ok) return { ok: false, status: res.status, error: `HTTP ${res.status}` };
    const data = await res.json();
    return { ok: true, status: res.status, version: data.version, build: data.build, date: data.date };
  } catch (err) {
    return { ok: false, status: 0, error: String(err && err.message || err) };
  }
}

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

const opts = parseArgs(process.argv.slice(2));
if (!opts.expected) {
  console.error('Missing --expected version and no version.json found');
  process.exit(2);
}

const deadline = Date.now() + opts.timeoutSec * 1000;
let lastPrimary = null;
let lastBackup = null;
let attempt = 0;

while (true) {
  attempt += 1;
  [lastPrimary, lastBackup] = await Promise.all([
    fetchVersion(opts.primary),
    fetchVersion(opts.backup),
  ]);
  const bothOk = lastPrimary.ok && lastBackup.ok;
  const verMatch = bothOk && lastPrimary.version === opts.expected && lastBackup.version === opts.expected;
  const buildMatch = opts.expectedBuild == null || (lastPrimary.build === opts.expectedBuild && lastBackup.build === opts.expectedBuild);

  if (verMatch && buildMatch) {
    const summary = { status: 'SYNC_OK', attempt, expected: opts.expected, primary: lastPrimary, backup: lastBackup };
    console.log(JSON.stringify(summary));
    process.exit(0);
  }
  if (Date.now() >= deadline) break;
  await sleep(opts.intervalSec * 1000);
}

const summary = {
  status: 'MISMATCH_OR_TIMEOUT',
  attempt,
  expected: opts.expected,
  primary: lastPrimary,
  backup: lastBackup,
};
console.error(JSON.stringify(summary));
process.exit(1);
