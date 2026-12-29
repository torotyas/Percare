'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const C = require('../js/ai-client.js');

test('備註會遮蔽電話與 Email', () => {
  assert.match(C.redactText('請打 0912-345-678 或 a.b@example.com 聯絡'), /已遮蔽/);
  assert.ok(!C.redactText('請打 0912-345-678').includes('0912'));
  const long='x'.repeat(200);
  assert.equal(C.redactText(long).length, 120);
});

test('inputHash 穩定且不同輸入不同值', () => {
  const a=C.inputHash({m:'trend',p:{x:1}});
  const b=C.inputHash({m:'trend',p:{x:1}});
  const c=C.inputHash({m:'trend',p:{x:2}});
  assert.equal(a,b);
  assert.notEqual(a,c);
});

test('petSlim 不含名字與晶片', () => {
  const slim=C.petSlim({name:'波比', chip:'900123', species:'dog', breed:'貴賓', birthday:'2014-09-01', sex:'公', attributes:{neutered:'已結紮'}, ageMonths:146});
  const s=JSON.stringify(slim);
  assert.ok(!s.includes('波比'));
  assert.ok(!s.includes('900123'));
  assert.equal(slim.species,'dog');
  assert.equal(slim.ageMonths,146);
});

test('Proxy 不回應時 analyze 在 timeoutMs 內結束並標 timeout', async () => {
  const prev = global.fetch;
  global.fetch = () => new Promise(() => {});
  const t0 = Date.now();
  let r;
  try{
    r = await C.analyze('plan', {month:'2026-12', pet:{species:'dog'}}, null, null, {timeoutMs:80, skipCache:true});
  }finally{
    global.fetch = prev;
  }
  const ms = Date.now()-t0;
  assert.equal(r.ok, false);
  assert.equal(r.error, 'timeout');
  assert.equal(r.fallback, true);
  assert.ok(ms >= 70 && ms < 800, 'settled in '+ms+'ms');
});

test('cancelInflight 會讓進行中的 analyze 立刻回 aborted', async () => {
  const prev = global.fetch;
  global.fetch = (url, opts) => new Promise((resolve, reject) => {
    const sig = opts && opts.signal;
    const abort = () => reject(Object.assign(new Error('aborted'), {name:'AbortError'}));
    if(sig){
      if(sig.aborted){ abort(); return; }
      sig.addEventListener('abort', abort, {once:true});
    }
  });
  let r;
  const t0 = Date.now();
  try{
    const p = C.analyze('plan', {month:'2026-12', pet:{species:'dog'}}, null, null, {timeoutMs:2000, skipCache:true});
    await new Promise(res=>setTimeout(res, 20));
    C.cancelInflight();
    r = await p;
  }finally{
    global.fetch = prev;
  }
  const ms = Date.now()-t0;
  assert.equal(r.ok, false);
  assert.equal(r.aborted, true);
  assert.equal(r.error, 'aborted');
  assert.ok(ms < 500, 'should abort immediately, took '+ms+'ms');
});

// 1.1.0 原生包裝：App 內沒有 /api/analyze，必須改呼叫 Vercel Proxy。
function withWindow(win, fn){
  const had=Object.prototype.hasOwnProperty.call(global,'window');
  const prev=global.window;
  global.window=win;
  try{ return fn(); } finally { if(had) global.window=prev; else delete global.window; }
}
test('網頁版仍呼叫同源 /api/analyze', () => {
  assert.equal(withWindow({location:{protocol:'https:',hostname:'petcare-ai-gold.vercel.app'}}, ()=>C.proxyUrl()), '/api/analyze');
  assert.equal(withWindow({location:{protocol:'http:',hostname:'localhost'}, Capacitor:{isNativePlatform:()=>false}}, ()=>C.proxyUrl()), '/api/analyze');
});
test('原生 App（Capacitor iOS／Android）改呼叫 Vercel Proxy', () => {
  const want='https://petcare-ai-gold.vercel.app/api/analyze';
  assert.equal(withWindow({location:{protocol:'capacitor:',hostname:'localhost'}, Capacitor:{isNativePlatform:()=>true}}, ()=>C.proxyUrl()), want);
  assert.equal(withWindow({location:{protocol:'https:',hostname:'localhost'}, Capacitor:{isNativePlatform:()=>true}}, ()=>C.proxyUrl()), want);
  assert.equal(withWindow({location:{protocol:'https:',hostname:'localhost'}, Capacitor:{}}, ()=>C.proxyUrl()), want);
  assert.equal(withWindow({location:{protocol:'capacitor:',hostname:'localhost'}}, ()=>C.proxyUrl()), want);
});
test('明確設定 PC.AI_PROXY_URL 時優先使用', () => {
  assert.equal(withWindow({location:{protocol:'capacitor:',hostname:'localhost'}, Capacitor:{isNativePlatform:()=>true}, PC:{AI_PROXY_URL:'https://example.test/'}}, ()=>C.proxyUrl()), 'https://example.test/api/analyze');
});
