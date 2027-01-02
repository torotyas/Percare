'use strict';
// 部署同步檢查腳本與 GitHub Actions workflow 的 dry-run 測試。
const { test } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { execFile } = require('node:child_process');

const SITE = process.env.PETCARE_SITE_DIR || '/workspace/petcare-120-prep/Percare';
const SCRIPT = path.join(SITE, 'scripts', 'verify-deploy-sync.mjs');
const WF = path.join(SITE, '.github', 'workflows', 'deploy-sync-check.yml');

function mockServer(payload, status = 200) {
  return new Promise(resolve => {
    const srv = http.createServer((req, res) => {
      res.statusCode = status;
      res.setHeader('Content-Type', 'application/json');
      res.end(typeof payload === 'string' ? payload : JSON.stringify(payload));
    });
    srv.listen(0, '127.0.0.1', () => resolve(srv));
  });
}

function runScript(args) {
  return new Promise(resolve => {
    execFile(process.execPath, [SCRIPT, ...args], { encoding: 'utf8', timeout: 10000 }, (err, stdout, stderr) => {
      resolve({ code: err ? (err.code ?? 1) : 0, stdout, stderr });
    });
  });
}

test('deploy-sync workflow 只在 main 觸發，不對 next/1.2.0 執行，含告警與回滾', () => {
  const yml = fs.readFileSync(WF, 'utf8');
  assert.match(yml, /branches:\s*\n\s*-\s*main/, '應只在 main 分支觸發');
  assert.ok(!yml.includes('next/1.2.0'), '不可在 next/1.2.0 觸發');
  assert.ok(yml.includes('gh issue create') && yml.includes('--assignee "torotyas"'), '應建立指派給 torotyas 的告警 issue');
  assert.ok(yml.includes('git revert --no-edit HEAD') && yml.includes('git push origin main'), '應自動 revert 並推回 main 觸發重部署');
  assert.ok(yml.includes("!startsWith(github.event.head_commit.message, 'Revert ')"), '應防止 revert 無窮迴圈');
});

test('verify-deploy-sync.mjs dry-run：兩站版本一致時回傳 0', async () => {
  const s1 = await mockServer({ version: '2027.1.5', build: 7, date: '2027-01-05' });
  const s2 = await mockServer({ version: '2027.1.5', build: 7, date: '2027-01-05' });
  try {
    const res = await runScript([
      '--expected', '2027.1.5',
      '--expected-build', '7',
      '--primary', 'http://127.0.0.1:' + s1.address().port + '/version.json',
      '--backup', 'http://127.0.0.1:' + s2.address().port + '/version.json',
      '--timeout-sec', '2',
      '--interval-sec', '1',
    ]);
    assert.equal(res.code, 0, res.stderr);
    const parsed = JSON.parse(res.stdout.trim());
    assert.equal(parsed.status, 'SYNC_OK');
  } finally {
    s1.close(); s2.close();
  }
});

test('verify-deploy-sync.mjs dry-run：兩站版本不一致時回傳非 0 並列出差異', async () => {
  const s1 = await mockServer({ version: '2027.1.5', build: 7, date: '2027-01-05' });
  const s2 = await mockServer({ version: '1.1.0', build: 5, date: '2026-12-29' });
  try {
    const res = await runScript([
      '--expected', '2027.1.5',
      '--expected-build', '7',
      '--primary', 'http://127.0.0.1:' + s1.address().port + '/version.json',
      '--backup', 'http://127.0.0.1:' + s2.address().port + '/version.json',
      '--timeout-sec', '1',
      '--interval-sec', '1',
    ]);
    assert.notEqual(res.code, 0);
    const parsed = JSON.parse(res.stderr.trim());
    assert.equal(parsed.status, 'MISMATCH_OR_TIMEOUT');
    assert.equal(parsed.primary.version, '2027.1.5');
    assert.equal(parsed.backup.version, '1.1.0');
  } finally {
    s1.close(); s2.close();
  }
});
