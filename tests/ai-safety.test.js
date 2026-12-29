'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const S = require('../js/ai-safety.js');

const OFFICIAL = '本作品提供之資訊僅供輔助參考，不能取代獸醫師之診斷、治療或專業建議。貓犬之健康與營養需求可能因個體狀況而異，如有健康疑慮或需要調整飲食與照護方式，請諮詢合格獸醫師。';

test('第 35 條原文與簡章完全一致', () => {
  assert.equal(S.DISCLAIMER, OFFICIAL);
  const html = S.disclaimerHtml();
  assert.match(html, /data-ai-disclaimer="1"/);
  assert.ok(html.includes(OFFICIAL));
  assert.ok(!/type=["']hidden["']|display\s*:\s*none|visibility\s*:\s*hidden/.test(html));
  assert.ok(!html.includes('<details'));
});

test('白名單句子不被誤殺', () => {
  assert.equal(S.sanitizeText(OFFICIAL), OFFICIAL);
  const r = S.sanitize({whenToContactVet:'建議盡快聯絡獸醫師。', note:'僅供輔助參考'});
  assert.equal(r.hits, 0);
  assert.equal(r.result.whenToContactVet, '建議盡快聯絡獸醫師。');
});

test('禁語會被改寫', () => {
  const r = S.sanitize({headline:'這可以診斷為腸胃炎。建議開始治療。處方 50 mg。'});
  assert.ok(r.hits >= 2);
  assert.ok(!/診斷為|開始治療|處方/.test(r.result.headline));
  assert.match(r.result.headline, /建議與獸醫師討論/);
});

test('預防保健不被當成禁語', () => {
  const r = S.sanitize({summary:'本月預防保健建議如下'});
  assert.equal(r.hits, 0);
  assert.equal(r.result.summary, '本月預防保健建議如下');
});

test('命中超過 2 句時 tooMany 為 true', () => {
  const r = S.sanitize({a:'這是診斷。', b:'需要治療。', c:'保證治癒。'});
  assert.equal(r.tooMany, true);
  assert.ok(r.hits > 2);
});

test('第 33 條：預防／避免／降低風險加健康名詞要改寫，預防保健與提醒名稱要保留', () => {
  const bad = S.sanitize({
    why:'日常清潔毛髮與環境，以預防皮膚問題。',
    tip:'注意清潔，避免耳道感染。',
    note:'適度活動有助降低關節發炎風險。'
  });
  assert.ok(bad.hits >= 3);
  assert.ok(!/預防皮膚問題|避免耳道感染|降低關節發炎風險/.test(JSON.stringify(bad.result)));
  assert.match(bad.result.why, /建議與獸醫師討論/);

  const ok = S.sanitize({
    summary:'本月預防保健建議如下',
    title:'心絲蟲預防（確認是否需要）',
    q:'接下來的預防保健（疫苗、驅蟲、健檢）建議怎麼安排？'
  });
  assert.equal(ok.hits, 0);
  assert.equal(ok.result.summary, '本月預防保健建議如下');
  assert.equal(ok.result.title, '心絲蟲預防（確認是否需要）');
  assert.equal(ok.result.q, '接下來的預防保健（疫苗、驅蟲、健檢）建議怎麼安排？');
});
