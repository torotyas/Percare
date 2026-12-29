const {test} = require('node:test');
const assert = require('node:assert/strict');
const V = require('../js/vet-pack.js');
const Safety = require('../js/ai-safety.js');

const NOW='2026-12-01T12:00:00+08:00';
function iso(daysAgo){
  const d=new Date(NOW); d.setDate(d.getDate()-daysAgo); return d.toISOString();
}

test('看診一頁只含必要欄位，不含晶片、電話與完整病歷', () => {
  const pack=V.buildVetPack({
    pet:{name:'豆豆',species:'dog',breed:'貴賓',sex:'公',chip:'900123456',ownerPhone:'0911222333'},
    age:'12 歲',
    checkins:[
      {at:iso(28),metrics:{weight:5.9,appetite:2,stool:'正常'}},
      {at:iso(2),metrics:{weight:5.6,appetite:1,stool:'偏軟'}}
    ],
    records:[
      {kind:'vaccine',title:'狂犬病',date:'2026-03-06',nextDate:'2027-03-01'},
      {kind:'allergy',title:'雞肉'},
      {kind:'medication',title:'某藥'}
    ],
    reminders:[{title:'心絲蟲預防',date:'2026-12-04',type:'heartworm'}],
    aiObservations:['近 30 天體重略降','近 7 天有食慾偏低的日子'],
    disclaimer:Safety.DISCLAIMER,
    now:NOW,
    weightUnit:'kg'
  });
  assert.equal(pack.pet.name,'豆豆');
  assert.equal(pack.pet.speciesLabel,'狗');
  assert.ok(!('chip' in pack.pet));
  assert.ok(V.assertMinimized(pack));
  assert.equal(pack.appetiteAbnormalDays,1);
  assert.equal(pack.stoolAbnormalDays,1);
  assert.ok(pack.vaccines.some(v=>v.title==='狂犬病'));
  assert.equal(pack.disclaimer, Safety.DISCLAIMER);
  const json=JSON.stringify(pack);
  assert.doesNotMatch(json,/0911222333|900123456|雞肉|某藥/);
});

test('QR 文字含必要事實與條款 35 核心句，不含電話或晶片', () => {
  const pack=V.buildVetPack({
    pet:{name:'豆豆',species:'dog',breed:'貴賓',chip:'900123456'},
    age:'12 歲',
    checkins:[{at:iso(1),metrics:{weight:5.7,appetite:2,stool:'正常'}}],
    records:[{kind:'vaccine',title:'狂犬病',date:'2026-03-06',nextDate:'2027-03-01'}],
    reminders:[],
    aiObservations:['紀錄看起來大致穩定'],
    disclaimer:Safety.DISCLAIMER,
    now:NOW
  });
  const t=V.qrText(pack);
  assert.match(t,/豆豆/);
  assert.match(t,/狂犬病/);
  assert.match(t,/不能取代獸醫師之診斷、治療或專業建議/);
  assert.doesNotMatch(t,/900123456|0911|電話|晶片/);
  assert.match(t,/僅含必要資料/);
});

test('畫面 HTML 必須完整出現第 35 條原文', () => {
  const pack=V.buildVetPack({
    pet:{name:'豆豆',species:'dog'},
    checkins:[],
    records:[],
    reminders:[],
    disclaimer:Safety.DISCLAIMER,
    now:NOW
  });
  const html=V.renderHtml(pack,'<svg></svg>',s=>s);
  assert.ok(html.includes(Safety.DISCLAIMER));
  assert.match(html,/data-ai-disclaimer/);
  assert.match(html,/體重趨勢/);
  assert.match(html,/id="vpShowQr"/);
  assert.match(html,/給獸醫掃描/);
  assert.doesNotMatch(html,/vp-qr-aside/);
  assert.match(html,/vp-qr-print/);
  assert.match(html,/print-only/);
});

const fs = require('fs');
const path = require('path');

test('給獸醫掃描的關閉鈕只綁 closeQr，工具列關閉才關整頁摘要', () => {
  const src = fs.readFileSync(path.join(__dirname,'../js/vet-pack.js'),'utf8');
  assert.match(src, /qclose\.onclick=e=>\{ e\.stopPropagation\(\); closeQr\(\); \}/);
  assert.match(src, /if\(e\.target===modal\) closeQr\(\);/);
  assert.match(src, /#vpClose'\)\.onclick=close/);
  assert.match(src, /function closeQr\(\)/);
  assert.match(src, /function openOverlay[\s\S]*const close=\(\)=>\{ closeQr\(\); ov\.classList\.remove\('on'\)/);
});
