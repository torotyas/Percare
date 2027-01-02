'use strict';
// Vercel API-only 守門測試：非 /api/*（除 /sw.js kill-switch 外）一律 301 轉址到 https://percare.pages.dev，且保留 CORS 與 /api/*。
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const SITE = process.env.PETCARE_SITE_DIR || '/workspace/petcare-120-prep/Percare';

test('vercel.json 將所有非 /api 路徑 301 轉址到 https://percare.pages.dev，並保留 /sw.js kill-switch', () => {
  const cfg = JSON.parse(fs.readFileSync(path.join(SITE, 'vercel.json'), 'utf8'));
  assert.ok(Array.isArray(cfg.redirects) && cfg.redirects.length >= 2);
  assert.equal(cfg.redirects[0].source, '/');
  assert.equal(cfg.redirects[0].destination, 'https://percare.pages.dev/');
  assert.equal(cfg.redirects[0].statusCode, 301);
  assert.equal(cfg.redirects[1].statusCode, 301);
  assert.equal(cfg.redirects[1].destination, 'https://percare.pages.dev/$1');
  assert.ok(cfg.redirects[1].source.includes('api/') && cfg.redirects[1].source.includes('sw\\.js'));
  assert.ok(cfg.rewrites.some(r => r.source === '/sw.js' && r.destination === '/api/sw-kill'));
});

test('api/sw-kill.js 回傳 200 JS 且會清快取、解除註冊並導向 percare.pages.dev', () => {
  const handler = require(path.join(SITE, 'api/sw-kill.js'));
  const headers = {};
  let body = '';
  const res = {
    statusCode: 0,
    setHeader(k, v) { headers[k.toLowerCase()] = v; },
    end(b) { body = String(b || ''); }
  };
  handler({ method: 'GET' }, res);
  assert.equal(res.statusCode, 200);
  assert.match(headers['content-type'], /javascript/);
  assert.match(headers['cache-control'], /no-store/);
  assert.ok(body.includes('caches.delete'));
  assert.ok(body.includes('registration.unregister'));
  assert.ok(body.includes('https://percare.pages.dev/'));
});

test('.vercelignore 排除前端靜態檔但保留 js/ai-safety.js', () => {
  const ig = fs.readFileSync(path.join(SITE, '.vercelignore'), 'utf8');
  assert.ok(ig.includes('*.html'));
  assert.ok(ig.includes('js/*'));
  assert.ok(ig.includes('!js/ai-safety.js'));
});
