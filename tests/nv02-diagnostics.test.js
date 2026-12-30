'use strict';
const { test, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const scrub = require('../lib/diagnostics-scrub');
const diagApi = require('../api/diagnostics');
const clientDiag = require('../js/diagnostics');

function mockRes(){
  const headers = {};
  let body = '';
  return {
    statusCode: 0,
    headers,
    setHeader(k, v){ headers[k.toLowerCase()] = v; },
    end(s){ body = s || ''; },
    json(){ return JSON.parse(body || '{}'); },
  };
}

beforeEach(() => {
  diagApi.diagHits.clear();
  clientDiag.resetStateForTest();
});

test('NV-02 個資過濾：email、電話、15 位晶片、token、JWT、查詢字串、UUID、IndexedDB 片段全移除', () => {
  const dirty = [
    '信箱 foo.bar@example.com',
    '手機 0912-345-678 與 +886-912-345-678 市話 03-3345678',
    '晶片 900123456789012',
    'JWT eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTYifQ.abcdef123',
    'Bearer mySecretToken123456',
    'token=abc123xyz',
    '網址 https://example.com/p?secret=1&user=kai',
    'UUID 123e4567-e89b-12d3-a456-426614174000',
    '"pets":[{"name":"豆豆"}]',
  ].join(' | ');

  for(const fn of [scrub.scrubText, clientDiag.scrubText]){
    const out = fn(dirty, 1000);
    assert.ok(!out.includes('foo.bar@example.com'), 'email leaked');
    assert.ok(!out.includes('0912-345-678'), 'mobile leaked');
    assert.ok(!out.includes('03-3345678'), 'landline leaked');
    assert.ok(!out.includes('900123456789012'), 'chip leaked');
    assert.ok(!out.includes('eyJhbGciOiJIUzI1NiJ9'), 'jwt leaked');
    assert.ok(!out.includes('mySecretToken123456'), 'bearer leaked');
    assert.ok(!out.includes('abc123xyz'), 'token kv leaked');
    assert.ok(!out.includes('secret=1'), 'query string leaked');
    assert.ok(!out.includes('123e4567-e89b-12d3-a456-426614174000'), 'uuid leaked');
    assert.ok(!out.includes('豆豆'), 'idb leaked');
    assert.ok(out.includes('[email]'));
    assert.ok(out.includes('[phone]'));
    assert.ok(out.includes('[chip]'));
    assert.ok(out.includes('[token]'));
    assert.ok(out.includes('[id]'));
  }
});

test('NV-02 白名單與選填 email：只留白名單欄位，email 只存在 reply_email', () => {
  const res = scrub.sanitizeDiagnosticsRow({
    kind: 'report',
    description: '提醒沒有跳出來，請寄到 user@example.com 聯絡我',
    reply_email: 'user@example.com',
    app_version: '1.2.0',
    platform: 'ios-app',
    locale: 'zh-Hant-TW',
    route: '/index.html?token=xyz',
    petName: '豆豆',
    photos: ['base64...'],
    meta: { online: true, native: true, screen: 'home', recentCodes: ['ai_timeout'], pets: ['豆豆'] },
  });
  assert.equal(res.ok, true);
  assert.equal(res.row.reply_email, 'user@example.com');
  assert.ok(!res.row.description.includes('user@example.com'));
  assert.ok(res.row.description.includes('[email]'));
  assert.equal(res.row.route, '/index.html');
  assert.equal(res.row.petName, undefined);
  assert.equal(res.row.photos, undefined);
  assert.equal(res.row.meta.pets, undefined);
  assert.deepEqual(res.row.meta.recentCodes, ['ai_timeout']);
});

test('NV-02 驗證：內容 < 5 字或無效 email 被拒絕', () => {
  assert.equal(scrub.sanitizeDiagnosticsRow({ kind: 'report', description: '   好  ' }).ok, false);
  assert.equal(scrub.sanitizeDiagnosticsRow({ kind: 'report', description: '提醒沒有出現的問題', reply_email: 'not-an-email' }).ok, false);
  assert.equal(scrub.sanitizeDiagnosticsRow({ kind: 'report', description: '提醒沒有出現的問題', reply_email: '' }).ok, true);
});

test('NV-02 端點：405、400、413、429、200 與 503', async () => {
  const inserted = [];
  const handler = diagApi.createHandler({ insertRow: async (row) => { inserted.push(row); } });

  // GET -> 405
  let res = mockRes();
  await handler({ method: 'GET', headers: {} }, res);
  assert.equal(res.statusCode, 405);
  assert.equal(inserted.length, 0);

  // Invalid POST -> 400
  res = mockRes();
  await handler({ method: 'POST', headers: { 'x-forwarded-for': '10.0.0.1' }, body: { kind: 'report', description: '短' } }, res);
  assert.equal(res.statusCode, 400);
  assert.equal(inserted.length, 0);

  // Too large -> 413
  res = mockRes();
  await handler({ method: 'POST', headers: { 'x-forwarded-for': '10.0.0.2' }, body: { kind: 'report', description: 'a'.repeat(13000) } }, res);
  assert.equal(res.statusCode, 413);
  assert.equal(inserted.length, 0);

  // Valid report -> 200
  res = mockRes();
  await handler({ method: 'POST', headers: { 'x-forwarded-for': '10.0.0.3' }, body: { kind: 'report', description: '提醒設定好之後沒有收到通知', reply_email: 'kai@example.com', app_version: '1.2.0', platform: 'web' } }, res);
  assert.equal(res.statusCode, 200);
  assert.equal(inserted.length, 1);
  assert.equal(inserted[0].kind, 'report');
  assert.equal(inserted[0].reply_email, 'kai@example.com');

  // Valid error -> 200
  res = mockRes();
  await handler({ method: 'POST', headers: { 'x-forwarded-for': '10.0.0.4' }, body: { kind: 'error', category: 'js', code: 'js_error', message: 'TypeError at 900123456789012', app_version: '1.2.0', platform: 'web' } }, res);
  assert.equal(res.statusCode, 200);
  assert.equal(inserted.length, 2);
  assert.ok(inserted[1].message.includes('[chip]'));
  assert.equal(inserted[1].reply_email, '');

  // Rate limit -> 429
  process.env.DIAG_RATE_LIMIT_MAX = '2';
  try{
    for(let i = 0; i < 2; i++){
      res = mockRes();
      await handler({ method: 'POST', headers: { 'x-forwarded-for': '10.0.0.9' }, body: { kind: 'error', category: 'ai', code: 'ai_timeout', message: 'timeout' } }, res);
      assert.equal(res.statusCode, 200);
    }
    res = mockRes();
    await handler({ method: 'POST', headers: { 'x-forwarded-for': '10.0.0.9' }, body: { kind: 'error', category: 'ai', code: 'ai_timeout', message: 'timeout' } }, res);
    assert.equal(res.statusCode, 429);
  } finally {
    delete process.env.DIAG_RATE_LIMIT_MAX;
  }

  // Missing DATABASE_URL / POSTGRES_URL env -> 503
  const prevDb = process.env.DATABASE_URL;
  const prevPg = process.env.POSTGRES_URL;
  delete process.env.DATABASE_URL;
  delete process.env.POSTGRES_URL;
  try{
    res = mockRes();
    await diagApi({ method: 'POST', headers: { 'x-forwarded-for': '10.0.0.10' }, body: { kind: 'error', category: 'ai', code: 'ai_timeout', message: 'timeout' } }, res);
    assert.equal(res.statusCode, 503);
    assert.equal(res.json().error, 'storage_not_configured');
  } finally {
    if(prevDb != null) process.env.DATABASE_URL = prevDb;
    if(prevPg != null) process.env.POSTGRES_URL = prevPg;
  }
});

test('NV-02 用戶端：去重、每分鐘 6 筆上限、忽略無害訊息、mailto 備援', () => {
  assert.equal(clientDiag.isBenign('ResizeObserver loop limit exceeded'), true);
  assert.equal(clientDiag.isBenign('Script error.'), true);
  assert.equal(clientDiag.isBenign('TypeError: cannot read property'), false);

  const t0 = 1_700_000_000_000;
  assert.equal(clientDiag.canSendError('fp1', t0), true);
  assert.equal(clientDiag.canSendError('fp1', t0 + 1000), false); // dedup within 60s
  for(let i = 2; i <= 6; i++) assert.equal(clientDiag.canSendError('fp' + i, t0 + i * 100), true);
  assert.equal(clientDiag.canSendError('fp7', t0 + 1000), false); // max 6 per minute

  const mailto = clientDiag.buildMailto('測試意見回饋');
  assert.ok(mailto.startsWith('mailto:kai.pobi666@gmail.com?'));
  assert.ok(mailto.includes(encodeURIComponent('測試意見回饋')));
});

test('NV-02 Neon 寫入器：參數化寫入、reply_email 空值轉 null、錯誤回 502', async () => {
  const calls = [];
  const mockSql = async (strings, ...values) => {
    calls.push({ sql: strings.join('?'), values });
    return [];
  };
  const inserter = diagApi.createNeonInserter(mockSql);
  const handler = diagApi.createHandler({ insertRow: inserter });

  // report with email
  let res = mockRes();
  await handler({ method: 'POST', headers: { 'x-forwarded-for': '10.0.0.21' }, body: { kind: 'report', description: '回饋測試內容含五字以上', reply_email: 'kai@example.com', app_version: '1.2.0', platform: 'web' } }, res);
  assert.equal(res.statusCode, 200);
  assert.equal(calls.length, 1);
  assert.match(calls[0].sql, /insert into public\.app_diagnostics/i);
  assert.equal(calls[0].values[6], 'kai@example.com');

  // error row -> reply_email must be null
  res = mockRes();
  await handler({ method: 'POST', headers: { 'x-forwarded-for': '10.0.0.22' }, body: { kind: 'error', category: 'js', code: 'js_err', message: 'boom' } }, res);
  assert.equal(res.statusCode, 200);
  assert.equal(calls.length, 2);
  assert.equal(calls[1].values[6], null);

  // DB failure -> 502 storage_failed
  const failHandler = diagApi.createHandler({
    insertRow: diagApi.createNeonInserter(async () => { throw new Error('conn refused'); }),
  });
  res = mockRes();
  await failHandler({ method: 'POST', headers: { 'x-forwarded-for': '10.0.0.23' }, body: { kind: 'error', category: 'ai', code: 'ai_err', message: 'boom' } }, res);
  assert.equal(res.statusCode, 502);
  assert.equal(res.json().error, 'storage_failed');
});

test('NV-02 SQL 遷移檔：Neon Postgres 開啟 RLS、收回 public 權限、reply_email 可空、含 [chip] 過濾與觸發器', () => {
  const sql = fs.readFileSync(path.join(__dirname, '..', 'db', 'app_diagnostics.sql'), 'utf8');
  assert.match(sql, /enable row level security/i);
  assert.match(sql, /revoke all on public\.app_diagnostics from public/i);
  assert.match(sql, /reply_email text default null/i);
  assert.ok(sql.includes("'[chip]'"));
  assert.match(sql, /create trigger app_diagnostics_scrub_trg/i);
  assert.match(sql, /delete from public\.app_diagnostics where created_at/i);
});
