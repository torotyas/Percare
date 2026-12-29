'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const L = require('../js/ai-local.js');

function ck(daysAgo, metrics, now){
  const d=new Date(now||'2026-12-01T12:00:00+08:00');
  d.setDate(d.getDate()-daysAgo);
  return {at:d.toISOString(), metrics};
}
const NOW='2026-12-01T12:00:00+08:00';
function many(n, fn){ return Array.from({length:n}, (_,i)=>fn(n-1-i)); }

test('RER / DER / 份量計算', () => {
  assert.equal(L.rerKcal(10), 394);
  const ev = L.energyFromWeight({species:'dog', attributes:{neutered:'已結紮'}, birthday:'2018-10-01'}, 10, 'kg');
  // 8+ years → senior, factor 1.4
  assert.equal(ev.factor, 1.4);
  assert.equal(ev.der, Math.round(394*1.4));
  assert.equal(L.gramsPerDay(360, 360), 100);
  const adult = L.energyFromWeight({species:'dog', attributes:{neutered:'已結紮'}, birthday:'2022-01-01'}, 10, 'kg', undefined);
  assert.equal(adult.factor, 1.6);
  const catN = L.derFactor({species:'cat', attributes:{neutered:'已結紮'}, birthday:'2022-01-01'});
  assert.equal(catN, 1.2);
  const g = L.toKg(5600, 'g');
  assert.equal(g, 5.6);
});

test('由成分估算熱量', () => {
  const est = L.estimateKcalPer100g({protein:24, fat:12, fiber:4, moisture:10});
  // carb = 100-24-12-4-10=50; 24*3.5+12*8.5+50*3.5 = 84+102+175=361
  assert.equal(est.kcal, 361);
  assert.equal(est.source, 'estimated_from_macros');
});

test('趨勢：資料不足', () => {
  const r = L.trend({checkins:[ck(1,{weight:5}), ck(0,{weight:5.1})], window:30, now:NOW, err:0.1});
  assert.equal(r.dataSufficiency, 'insufficient');
  assert.match(r.headline, /不夠/);
  assert.equal(r.source, 'local');
});

test('趨勢：體重 30 天下降約 10% 為紅', () => {
  const checkins = many(15, i => ck(29-Math.floor(i*29/14), {weight: i<2?5.0:4.5}, NOW));
  const r = L.trend({checkins, window:30, now:NOW, err:0.1});
  assert.equal(r.level, 'red');
  assert.ok(r.changes.some(c=>c.metric==='weight'));
  assert.match(r.whenToContactVet, /建議盡快聯絡獸醫師/);
});

test('趨勢：體重 30 天下降約 5% 為黃', () => {
  const checkins = many(12, i => ck(29-Math.floor(i*29/11), {weight: i<2?5.9:5.6}, NOW));
  const r = L.trend({checkins, window:30, now:NOW, err:0.1});
  assert.equal(r.level, 'yellow');
});

test('趨勢：變化在 err 內不升級', () => {
  const checkins = many(10, i => ck(20-i, {weight:5.00+(i%2)*0.05}, NOW));
  const st = L.localStats(checkins, 30, NOW, 0.1);
  assert.equal(st.weightChangePct30, 0);
  const r = L.trend({checkins, window:30, now:NOW, err:0.1});
  assert.equal(r.level, 'green');
});

test('趨勢：有血為紅、食慾沒吃為黃、嘔吐兩次為黃', () => {
  const blood = many(5, i => ck(6-i, {weight:5, stool:i===0?'有血':'正常', appetite:2}, NOW));
  assert.equal(L.trend({checkins:blood, window:30, now:NOW, err:0.1}).level, 'red');
  const noeat = many(5, i => ck(6-i, {weight:5, stool:'正常', appetite:i===1?0:2}, NOW));
  assert.equal(L.trend({checkins:noeat, window:30, now:NOW, err:0.1}).level, 'yellow');
  const vomit = many(5, i => ck(6-i, {weight:5, stool:'正常', appetite:2, vomit:i===0||i===2}, NOW));
  assert.equal(L.trend({checkins:vomit, window:30, now:NOW, err:0.1}).level, 'yellow');
});

test('時程顧問：高齡犬且健檢過久會建議健檢，type 都在白名單', () => {
  const r = L.plan({
    now: NOW,
    pet:{species:'dog', breed:'貴賓', ageMonths:146, attributes:{neutered:'已結紮', size:'小型'}},
    history:{vaccine:[{title:'狂犬病', date:'2026-03-10', nextDate:'2026-12-20'}], checkup:[{date:'2026-05-20'}], deworm:[{date:'2026-08-01'}], heartworm:[], dental:{brush30d:4}},
    existingReminders:[]
  });
  assert.ok(r.items.every(it=>L.RTYPES.includes(it.type)));
  assert.ok(r.items.some(it=>it.type==='checkup'&&it.alreadyCovered===false));
  assert.ok(r.items.some(it=>it.type==='vaccine'));
  assert.ok(r.seniorTips.length>0);
});

test('時程顧問：已有提醒則 alreadyCovered', () => {
  const r = L.plan({
    now: NOW,
    pet:{species:'dog', ageMonths:48, attributes:{neutered:'已結紮'}},
    history:{checkup:[{date:'2026-10-01'}], deworm:[{date:'2026-11-01'}]},
    existingReminders:[{type:'deworm', title:'驅蟲', date:'2027-02-01'}]
  });
  const dew=r.items.find(i=>i.type==='deworm');
  assert.ok(dew);
  assert.equal(dew.alreadyCovered, true);
});

test('看診摘要本地樣板會產出 3 到 5 個問題', () => {
  const checkins = many(12, i => ck(29-Math.floor(i*29/11), {weight:i<2?5.9:5.6, appetite:i>9?1:2, stool:i===10?'偏軟':'正常'}, NOW));
  const r = L.vetbrief({pet:{species:'dog', ageMonths:146, attributes:{size:'小型'}}, checkins, now:NOW, observations:[{d:'2026-11-20', text:'早上吐了一次黃水'}]});
  assert.ok(r.questionsForVet.length>=3 && r.questionsForVet.length<=5);
  assert.ok(r.keyChanges.length>=1);
  assert.ok(r.timeline.some(t=>/黃水/.test(t.text)));
  assert.ok(!/診斷|處方|治癒/.test(JSON.stringify(r)));
});

test('空的成分不可估出 350（不可把 100g 全算成碳水）', () => {
  assert.equal(L.estimateKcalPer100g({}), null);
  assert.equal(L.estimateKcalPer100g({protein:'', fat:'', fiber:'', moisture:''}), null);
  assert.equal(L.estimateKcalPer100g({fiber:4, moisture:10}), null);
});
